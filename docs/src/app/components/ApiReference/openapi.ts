import spec from "../../../../public/openapi.json";

type Schema = {
  $ref?: string;
  type?: string | string[];
  const?: unknown;
  enum?: string[];
  examples?: string[];
  "x-enumDescriptions"?: Record<string, string>;
  "x-enumGroups"?: Record<string, string>;
  "x-group"?: string;
  description?: string;
  default?: unknown;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  discriminator?: { propertyName: string; mapping?: Record<string, string> };
};
type Example = { summary?: string; value: unknown };
type Media = { schema?: Schema; example?: unknown; examples?: Record<string, Example> };
type Response = { description: string; headers?: Record<string, { description?: string }>; content?: Record<string, Media> };
type Operation = {
  description?: string;
  requestBody?: { content: Record<string, Media> };
  responses: Record<string, Response>;
  security?: Record<string, string[]>[];
};
type Document = {
  servers?: { url: string; variables?: Record<string, { default: string }> }[];
  security?: Record<string, string[]>[];
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema>; securitySchemes?: Record<string, { type: string; scheme?: string }> };
};

const document = spec as unknown as Document;

export type OperationRef = { path: string; method: string };

function getOperation({ path, method }: OperationRef) {
  const operation = document.paths[path]?.[method];
  if (!operation) throw new Error(`openapi.json has no ${method.toUpperCase()} ${path}`);
  return operation;
}

const refName = (schema: Schema) => schema.$ref?.split("/").pop();
const resolve = (schema: Schema): Schema => (schema.$ref ? document.components.schemas[refName(schema)!] : schema);
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const code = (value: unknown) => `\`${String(value)}\``;

// Escapes what MDX reads as JSX, outside inline code
function text(value = "") {
  return value
    .split(/(`[^`]*`)/)
    .map((part, index) => (index % 2 ? part : part.replace(/[{}<>]/g, "\\$&")))
    .join("")
    .replace(/\s*\n\s*/g, " ");
}

// A schema name such as EventsQuery reads as "Events query"
const words = (name: string) => capitalize(name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, " ").toLowerCase());

const tabs = (items: string[], panels: string[]) =>
  `<Tabs items={${JSON.stringify(items)}}>\n${panels.map((panel) => `<Tabs.Tab>\n\n${panel}\n\n</Tabs.Tab>`).join("\n")}\n</Tabs>`;

function typeOf(schema: Schema): string {
  const resolved = resolve(schema);
  if (resolved.const !== undefined) return JSON.stringify(resolved.const);
  if (resolved.type === "array") return `${typeOf(resolved.items ?? {})}[]`;
  if (Array.isArray(resolved.type)) return resolved.type.join(" | ");
  return resolved.type ?? "any";
}

// A pattern such as ^gp\.[^\p{C}]{1,64}$ reads as gp.<key>, with the placeholder its description uses
function patternValue(schema: Schema) {
  const prefix = schema.pattern!.replace(/^\^/, "").match(/^(?:\\.|[^\\[(.*+?{|$])*/)![0];
  return prefix.replace(/\\(.)/g, "$1") + (schema.description?.match(/<\w+>/)?.[0] ?? "<value>");
}

type Value = { value: string; description?: string; group?: string; known?: boolean };

// An extensible enum says so in its description and lists its known values as examples, in its own schema or in
// a branch of the anyOf that makes it nullable
function valuesOf(schema: Schema, extensible = !!resolve(schema).description?.startsWith("Extensible enum:")): Value[] | undefined {
  const resolved = resolve(schema);
  if (resolved.type === "array" && resolved.items) return valuesOf(resolved.items, extensible);
  if (resolved.enum) {
    return resolved.enum.map((value) => ({
      value,
      description: resolved["x-enumDescriptions"]?.[value],
      group: resolved["x-enumGroups"]?.[value],
    }));
  }
  if (extensible && resolved.examples) return resolved.examples.map((value) => ({ value, known: true }));
  return resolved.anyOf?.flatMap((branch) =>
    branch.pattern
      ? [{ value: patternValue(branch), description: branch.description, group: branch["x-group"] }]
      : (valuesOf(branch, extensible) ?? []),
  );
}

type Field = { name: string; schema: Schema; required: boolean };

// Required fields first, then after an object its fields as name.field, and after an array its objects' fields
// as name[].field
function fieldsOf(schema: Schema, prefix = ""): Field[] {
  const resolved = resolve(schema);
  const required = new Set(resolved.required ?? []);
  return Object.entries(resolved.properties ?? {})
    .map(([name, property]) => ({ name: prefix + name, schema: property, required: required.has(name) }))
    .sort((a, b) => Number(b.required) - Number(a.required))
    .flatMap((field) => {
      const { items, properties } = resolve(field.schema);
      if (properties) return [field, ...fieldsOf(field.schema, `${field.name}.`)];
      return [field, ...(items && resolve(items).properties ? fieldsOf(items, `${field.name}[].`) : [])];
    });
}

const fieldId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// A field whose values have descriptions lists them under itself; other fields link to these lists
type ValueList = { field: Field; values: Value[] };

// A field with the same values as an earlier list links to that list instead of repeating it
function valueListsOf(schema: Schema): ValueList[] {
  const lists: ValueList[] = [];
  for (const field of fieldsOf(schema)) {
    const values = valuesOf(field.schema);
    if (!values?.some(({ description }) => description)) continue;
    const key = JSON.stringify(values.map(({ value }) => value));
    if (!lists.some((list) => JSON.stringify(list.values.map(({ value }) => value)) === key)) lists.push({ field, values });
  }
  return lists;
}

// Values without descriptions as code chips; values that a list covers as a link to it
function valuesSentence(values: Value[], lists: ValueList[], idPrefix = "") {
  const names = new Set(values.map(({ value }) => value));
  const covering = lists.filter((list) => list.values.every(({ value }) => names.has(value)));
  const covered = new Set(covering.flatMap((list) => list.values.map(({ value }) => value)));
  const rest = values.filter(({ value }) => !covered.has(value)).map(({ value }) => code(value));
  if (!covering.length) return `${values.some(({ known }) => known) ? "Known values:" : "One of"} ${rest.join(" ")}`;
  const links = covering.map(({ field }) => `[${code(field.name)}](#${idPrefix}${fieldId(field.name)})`);
  if (!rest.length) return `A value of ${links.join(" or ")}.`;
  return `One of ${[...rest, `a value of ${links.join(" or ")}`].join(", or ")}.`;
}

type Row = { value: string; markdown: string; group?: string };

// Lists past `visible` values split into their groups, and the groups past `visible` values wait behind "Show N more"
function valueListMdx(rows: Row[], visible = 8) {
  const row = ({ value, markdown }: Row) => `<ValueRow value={${JSON.stringify(value)}}>${markdown}</ValueRow>`;
  const list = (items: string[], shown: number, more: number) =>
    `<ValueList visible={${shown}} more={${more}}>\n${items.join("\n")}\n</ValueList>`;
  if (rows.length <= visible + 2) return list(rows.map(row), rows.length, 0);

  const titles = [...new Set(rows.flatMap(({ group }) => (group ? [group] : [])))];
  const groups = [...titles, undefined]
    .map((title) => ({ title: title ?? "Other", rows: rows.filter(({ group }) => group === title) }))
    .filter((group) => group.rows.length);

  const items: string[] = [];
  let shownRows = 0;
  let shownItems = 0;
  let open = true;
  for (const group of groups) {
    items.push(`\n#### ${group.title}\n`, ...group.rows.map(row));
    open &&= shownRows === 0 || shownRows + group.rows.length <= visible + 2;
    if (open) {
      shownRows += group.rows.length;
      shownItems = items.length;
    }
  }
  return list(items, shownItems, rows.length - shownRows);
}

const valueRows = (values: Value[]): Row[] =>
  values.map(({ value, description, group }) => ({ value, markdown: text(description), group }));

// A body built from the schema, for responses the spec has no example for
function sample(schema: Schema): unknown {
  const resolved = resolve(schema);
  if (resolved.const !== undefined) return resolved.const;
  if (resolved.enum) return resolved.enum[0];
  if (resolved.properties) {
    const required = resolved.required ?? [];
    return Object.fromEntries(
      Object.entries(resolved.properties)
        .filter(([name]) => required.includes(name))
        .map(([name, property]) => [name, sample(property)]),
    );
  }
  if (resolved.type === "array") return [sample(resolved.items ?? {})];
  if (resolved.type === "integer" || resolved.type === "number") return 0;
  return resolved.type === "boolean" ? true : "string";
}

// Short arrays and objects stay on one line, as in the guide's examples
function inlineJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(inlineJson).join(", ")}]`;
  if (value && typeof value === "object")
    return `{ ${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${inlineJson(entry)}`).join(", ")} }`;
  return JSON.stringify(value);
}

function json(value: unknown, indent = ""): string {
  const inline = inlineJson(value);
  if (!value || typeof value !== "object" || indent.length + inline.length <= 72) return inline;
  const inner = `${indent}  `;
  const entries = Array.isArray(value)
    ? value.map((entry) => inner + json(entry, inner))
    : Object.entries(value).map(([key, entry]) => `${inner}${JSON.stringify(key)}: ${json(entry, inner)}`);
  const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  return `${open}\n${entries.join(",\n")}\n${indent}${close}`;
}

function serverUrl() {
  const server = document.servers?.[0];
  if (!server) return "";
  return server.url.replace(/\{(\w+)\}/g, (_, name: string) => server.variables?.[name]?.default ?? "");
}

function curl(ref: OperationRef, body: unknown, tokenVariable: string) {
  const schemes = (getOperation(ref).security ?? document.security ?? []).flatMap((requirement) => Object.keys(requirement));
  const bearer = schemes.some((name) => document.components.securitySchemes?.[name]?.scheme === "bearer");
  const lines = [`curl ${ref.method === "post" ? "" : `-X ${ref.method.toUpperCase()} `}${serverUrl()}${ref.path}`];
  if (bearer) lines.push(`  -H "Authorization: Bearer $${tokenVariable}"`);
  lines.push(`  -H "Content-Type: application/json"`, `  -d '${json(body, "  ").replaceAll("'", "'\\''")}'`);
  return lines.join(" \\\n");
}

const fence = (language: string, body: string, title?: string) =>
  `\`\`\`${language}${title ? ` filename=${JSON.stringify(title)}` : ""}\n${body}\n\`\`\``;

// One variant per discriminator value, each labelled with its schema's name
function bodyVariants(ref: OperationRef) {
  const media = Object.values(getOperation(ref).requestBody?.content ?? {})[0];
  const schema = media?.schema ?? {};
  const mapping = schema.discriminator?.mapping;
  const variants = mapping
    ? Object.entries(mapping).map(([key, $ref]) => ({ key, schema: { $ref } }))
    : (schema.oneOf ?? [schema]).map((variant) => ({ key: refName(variant) ?? "body", schema: variant }));
  return {
    media,
    discriminator: schema.discriminator?.propertyName,
    variants: variants.map((variant) => ({ ...variant, label: words(refName(variant.schema) ?? variant.key) })),
  };
}

export function descriptionMdx(ref: OperationRef) {
  return text(getOperation(ref).description);
}

function requestMdx(ref: OperationRef, tokenVariable: string) {
  const { media, discriminator, variants } = bodyVariants(ref);
  const examples = Object.values(media?.examples ?? {});
  const kindOf = (example: Example) => discriminator && (example.value as Record<string, unknown>)[discriminator];
  // In the order of the body's tabs
  const ordered = discriminator ? variants.flatMap(({ key }) => examples.filter((example) => kindOf(example) === key)) : examples;
  const title = `${ref.method.toUpperCase()} ${ref.path}`;
  const panels = ordered.map((example) => fence("bash", curl(ref, example.value, tokenVariable), title));
  const labels = ordered.map((example, index) => example.summary ?? `Example ${index + 1}`);
  return panels.length > 1 ? tabs(labels, panels) : (panels[0] ?? "");
}

// Every example of a response, each titled with its summary: one per error code that shares the status
function responseExamples(media: Media | undefined) {
  if (!media) return [];
  if (media.example !== undefined) return [{ title: "Response", value: media.example }];
  const examples = Object.values(media.examples ?? {}).map(({ summary, value }) => ({ title: summary ?? "Response", value }));
  return examples.length || !media.schema ? examples : [{ title: "Response", value: sample(media.schema) }];
}

function responseMdx(response: Response) {
  const media = Object.values(response.content ?? {})[0];
  const headers = Object.entries(response.headers ?? {}).map(([name, header]) => `${code(name)} header: ${text(header.description)}`);
  const fields = media?.schema ? fieldsOf(media.schema) : [];
  const rows = fields.map((field) => {
    const values = valuesOf(field.schema);
    const description = resolve(field.schema).description ?? "";
    const listed = values?.every(({ value }) => description.includes(value));
    return { value: field.name, markdown: [text(description), values && !listed && `${valuesSentence(values, [])}.`].filter(Boolean).join(" ") };
  });
  return [
    ...responseExamples(media).map(({ title, value }) => fence("json", json(value), title)),
    [text(response.description), ...headers].join(" "),
    rows.length && valueListMdx(rows),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// The request examples, then the response for each status
export function exampleCardMdx(ref: OperationRef, tokenVariable: string) {
  const responses = Object.entries(getOperation(ref).responses);
  return [
    requestMdx(ref, tokenVariable),
    tabs(
      responses.map(([status]) => status),
      responses.map(([, response]) => responseMdx(response)),
    ),
  ].join("\n\n");
}

// The discriminator and the fields every variant has alike, then a section per variant with its own fields.
// A name[].field stays with its array, so it is shared only when the array is.
function splitFields(ref: OperationRef) {
  const { discriminator, variants } = bodyVariants(ref);
  const perVariant = variants.map((variant) => ({ ...variant, fields: fieldsOf(variant.schema), lists: valueListsOf(variant.schema) }));
  const names = [...new Set(perVariant.flatMap(({ fields }) => fields.map(({ name }) => name)))].filter((name) => name !== discriminator);
  const alike = (name: string) => {
    const fields = perVariant.map((variant) => JSON.stringify(variant.fields.find((field) => field.name === name) ?? null));
    return fields.every((field) => field === fields[0]);
  };
  const shared = names.filter((name) => alike(name) && alike(name.split("[].")[0]));
  const sections = perVariant.map((variant) => ({
    ...variant,
    id: fieldId(variant.label),
    idPrefix: `${variant.key}-`,
    names: names.filter((name) => !shared.includes(name) && variant.fields.some((field) => field.name === name)),
  }));
  return { discriminator, perVariant, shared, sections: sections.filter((section) => section.names.length) };
}

function metaMdx(field: Field) {
  const schema = resolve(field.schema);
  const items: string[] = [];
  if (field.required) items.push("<FieldRequired />");
  if (schema.default !== undefined) items.push(`<span>Default ${code(schema.default)}</span>`);
  // A maximum of Number.MAX_SAFE_INTEGER is Zod's bound on any integer, not a limit of the API
  if (schema.minimum !== undefined && schema.maximum !== undefined && schema.maximum !== Number.MAX_SAFE_INTEGER) {
    items.push(`<span>${schema.minimum} to ${schema.maximum}</span>`);
  }
  if (schema.minItems) items.push(`<span>At least ${schema.minItems}</span>`);
  // A description that names the format, such as YYYY-MM-DD, already says what the pattern checks
  if (schema.pattern && !/\bformat\b/.test(schema.description ?? "")) items.push(`<span>Pattern ${code(schema.pattern)}</span>`);
  return `<FieldMeta type={${JSON.stringify(typeOf(field.schema))}}>${items.join("")}</FieldMeta>`;
}

const sentencesOf = (value = "") => value.split(/(?<=\.)\s+/).filter(Boolean);

function fieldBodyMdx(field: Field, lists: ValueList[], idPrefix = "") {
  const schema = resolve(field.schema);
  const values = valuesOf(field.schema);
  const own = lists.find((list) => list.field.name === field.name);
  // Sentences that list every value or repeat the default make way for the chips
  const listsAll = (sentence: string) => !own && !!values && values.every(({ value }) => sentence.includes(value));
  const isDefault = (sentence: string) => schema.default !== undefined && sentence === `Defaults to ${schema.default}.`;
  const sentences = sentencesOf(schema.description).filter((sentence) => !listsAll(sentence) && !isDefault(sentence));
  const parts = [text(sentences.join(" "))];
  if (own) parts.push(valueListMdx(valueRows(own.values)));
  else if (values) parts.push(valuesSentence(values, lists, idPrefix));
  return parts.filter(Boolean).join("\n\n");
}

// The discriminator lists each variant with its description; a first sentence they all share is said once above
function discriminatorMdx(field: Field, values: Value[]) {
  const firsts = values.map(({ description }) => sentencesOf(description)[0]);
  const shared = firsts.every((first) => first && first === firsts[0]) ? firsts[0] : undefined;
  const rows = values.map(({ value, description = "" }) => ({
    value,
    markdown: text(shared ? description.slice(shared.length).trim() : description),
  }));
  return [metaMdx(field), shared && text(shared), valueListMdx(rows)].filter(Boolean).join("\n\n");
}

const fieldHeading = (name: string, idPrefix = "") =>
  `${name.includes("[].") ? "####" : "###"} ${code(name)} [#${idPrefix}${fieldId(name)}]`;

export function fieldBlocksMdx(ref: OperationRef) {
  const { discriminator, perVariant, shared, sections } = splitFields(ref);
  const find = (fields: Field[], name: string) => fields.find((field) => field.name === name)!;
  const block = (field: Field, lists: ValueList[], idPrefix = "") =>
    [fieldHeading(field.name, idPrefix), metaMdx(field), fieldBodyMdx(field, lists, idPrefix)].join("\n\n");

  // Each variant's description of the discriminator; a first sentence they all share is said once, under the field
  const descriptions = perVariant.map(({ schema }) => (discriminator && resolve(resolve(schema).properties![discriminator]).description) || "");
  const firsts = descriptions.map((description) => sentencesOf(description)[0]);
  const sharedFirst = firsts.every((first) => first && first === firsts[0]);
  const kind =
    discriminator &&
    [
      fieldHeading(discriminator),
      discriminatorMdx(
        { ...find(perVariant[0].fields, discriminator), schema: { type: "string" } },
        perVariant.map(({ key }, index) => ({ value: key, description: descriptions[index] })),
      ),
    ].join("\n\n");

  return [
    "## Request Body",
    kind,
    ...shared.map((name) => block(find(perVariant[0].fields, name), perVariant[0].lists)),
    ...sections.flatMap((section) => {
      const index = perVariant.findIndex(({ key }) => key === section.key);
      const intro = sharedFirst ? descriptions[index].slice(firsts[index].length).trim() : descriptions[index];
      return [
        `## ${section.label} [#${section.id}]`,
        text(intro),
        ...section.names.map((name) => block(find(section.fields, name), section.lists, section.idPrefix)),
      ];
    }),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// The headings fieldBlocksMdx renders, for "On this page": rendered by a component, they never reach Nextra's toc
export function fieldsToc(ref: OperationRef) {
  const { discriminator, shared, sections } = splitFields(ref);
  const entries = (names: string[], idPrefix = "") =>
    names.filter((name) => !name.includes("[].")).map((name) => ({ depth: 3, value: name, id: idPrefix + fieldId(name) }));
  return [
    { depth: 2, value: "Request Body", id: "request-body" },
    ...entries([...(discriminator ? [discriminator] : []), ...shared]),
    ...sections.flatMap((section) => [{ depth: 2, value: section.label, id: section.id }, ...entries(section.names, section.idPrefix)]),
  ];
}
