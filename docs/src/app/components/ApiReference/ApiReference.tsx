import type { ReactNode } from "react";
import { compileMdx } from "nextra/compile";
import { Code, Tabs } from "nextra/components";
import { MDXRemote } from "nextra/mdx-remote";
import { descriptionMdx, exampleCardMdx, fieldBlocksMdx, type OperationRef } from "./openapi";
import { TabsInPlace } from "./TabsInPlace";
import { ValueList } from "./ValueList";

function ValueRow({ value, children }: { value: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 py-0.5">
      <div className="min-w-44 shrink-0">
        <Code>{value}</Code>
      </div>
      <div className="min-w-0 flex-1 basis-64">{children}</div>
    </div>
  );
}

function FieldMeta({ type, children }: { type: string; children?: ReactNode }) {
  return (
    <div className="text-muted-foreground mt-2 flex flex-wrap items-baseline gap-x-3 text-sm">
      <Code>{type}</Code>
      {children}
    </div>
  );
}

function FieldRequired() {
  return <span className="text-foreground font-medium">Required</span>;
}

// The spec renders as Markdown through Nextra's own pipeline, so its tabs, code blocks and headings match the docs
async function Markdown({ source }: { source: string }) {
  const compiledSource = await compileMdx(source, { defaultShowCopyCode: true });
  return <MDXRemote compiledSource={compiledSource} components={{ Tabs, ValueList, ValueRow, FieldMeta, FieldRequired }} />;
}

export function ApiDescription(props: OperationRef) {
  return <Markdown source={descriptionMdx(props)} />;
}

export function ApiExampleCard({ tokenVariable, ...ref }: OperationRef & { tokenVariable: string }) {
  return (
    <TabsInPlace>
      <Markdown source={exampleCardMdx(ref, tokenVariable)} />
    </TabsInPlace>
  );
}

export function ApiBodyFields({ tabSuffix, ...ref }: OperationRef & { tabSuffix?: string }) {
  return (
    <TabsInPlace className="api-fields">
      <Markdown source={fieldBlocksMdx(ref, tabSuffix)} />
    </TabsInPlace>
  );
}
