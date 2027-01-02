import moment from 'moment-timezone';
import { z } from 'zod';
import {
  ANNOTATION_COLOR_TOKENS,
  ANNOTATION_DESCRIPTION_INPUT_MAX_LENGTH,
  ANNOTATION_LABEL_INPUT_MAX_LENGTH,
} from '@/entities/dashboard/annotation.entities';
import { McpDateRangeSchema } from '@/mcp/entities/mcp.entities';
import { TIMEZONE_INPUT } from '@/mcp/tools/describe';
import { CREATE_ONLY, type WriteTarget, type WriteTool } from '@/mcp/tools/write/types';
import { dashboardUrl } from '@/mcp/utils/dashboardUrl';
import { parseToolInput } from '@/mcp/utils/parseToolInput';
import { createDashboardAnnotation } from '@/services/dashboard/annotations.service';
import { DEFAULT_ANNOTATION_COLOR_TOKEN } from '@/utils/chartAnnotations';
import { isValidDayKey, parseDayKey } from '@/utils/timezone';

const DESCRIPTION =
  "Add an annotation to the dashboard's overview chart: a labeled marker for an event such as a deploy, a release or a campaign launch. The user behind this connection or token is recorded as its author, and everyone with access to the dashboard sees it. The marker sits on the chart point whose period (an hour, a day, ...) contains its date. The chart does not draw its current, unfinished period, so a marker dated in it, such as one dated now, appears once that period ends. Markers added in the dashboard behave the same way, so don't add the annotation again. To edit or delete an annotation, use the dashboard.";

const INPUTS = {
  label: `Short name shown on the marker, at most ${ANNOTATION_LABEL_INPUT_MAX_LENGTH} characters, e.g. "Deploy v2.3".`,
  description: `Longer note shown when hovering over the marker, at most ${ANNOTATION_DESCRIPTION_INPUT_MAX_LENGTH} characters.`,
  colorToken: `Marker color, one of ${ANNOTATION_COLOR_TOKENS.join(', ')}. Defaults to ${DEFAULT_ANNOTATION_COLOR_TOKEN}.`,
  date: 'When the event happened. A date such as "2026-12-14" marks the start of that day in timezone, where a click on that day in the chart puts a marker. A date-time such as "2026-12-14T09:30" is local time in timezone, and one with an offset or Z, such as "2026-12-14T09:30:00Z", is used as given. Defaults to now.',
  timezone:
    'IANA time zone that date is read in, e.g. "Europe/Berlin" or "UTC". Pick the zone the dashboard is viewed in, so a date marks the right day. Unknown time zones are rejected.',
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?$/;

const INVALID_DATE =
  'date must be a real ISO 8601 date such as "2026-12-14" or date-time such as "2026-12-14T09:30" or "2026-12-14T09:30:00Z"';

function resolveDate(date: string, timezone: string): Date | null {
  if (DATE_ONLY.test(date)) return isValidDayKey(date) ? parseDayKey(date, timezone) : null;
  if (!DATE_TIME.test(date)) return null;
  // moment-timezone reads the wall clock in the zone only when the date-time has no offset
  const instant = moment.tz(date, moment.ISO_8601, true, timezone);
  return instant.isValid() ? instant.toDate() : null;
}

const CreateAnnotationInputBaseSchema = z.object({
  label: z
    .string({ error: (issue) => (issue.input === undefined ? 'label is required' : undefined) })
    .trim()
    .min(1, 'label must not be empty')
    .max(
      ANNOTATION_LABEL_INPUT_MAX_LENGTH,
      `label must be at most ${ANNOTATION_LABEL_INPUT_MAX_LENGTH} characters`,
    )
    .describe(INPUTS.label),
  description: z
    .string()
    .trim()
    .max(
      ANNOTATION_DESCRIPTION_INPUT_MAX_LENGTH,
      `description must be at most ${ANNOTATION_DESCRIPTION_INPUT_MAX_LENGTH} characters`,
    )
    .optional()
    .describe(INPUTS.description),
  colorToken: z
    .enum(ANNOTATION_COLOR_TOKENS, { error: `colorToken must be one of ${ANNOTATION_COLOR_TOKENS.join(', ')}` })
    .optional()
    .describe(INPUTS.colorToken),
  date: z.string().optional().describe(INPUTS.date),
  timezone: McpDateRangeSchema.shape.timezone.describe(INPUTS.timezone),
});

export const CreateAnnotationInputSchema = CreateAnnotationInputBaseSchema.transform((input, ctx) => {
  const date = input.date === undefined ? new Date() : resolveDate(input.date, input.timezone);
  if (!date) {
    ctx.addIssue({ code: 'custom', path: ['date'], message: INVALID_DATE });
    return z.NEVER;
  }
  return { ...input, date };
});

async function createAnnotation(params: unknown, target: WriteTarget) {
  const input = parseToolInput(CreateAnnotationInputSchema, params);
  const annotation = await createDashboardAnnotation({
    dashboardId: target.dashboardId,
    chartId: 'overview',
    date: input.date,
    label: input.label,
    description: input.description || null,
    colorToken: input.colorToken ?? null,
    createdById: target.userId,
  });

  return {
    id: annotation.id,
    date: annotation.date.toISOString(),
    url: dashboardUrl(target.dashboardId),
  };
}

export const CREATE_ANNOTATION_TOOL: WriteTool = {
  name: 'create_annotation',
  title: 'Add annotation',
  description: DESCRIPTION,
  inputSchema: CreateAnnotationInputBaseSchema,
  scope: 'annotations:write',
  annotations: CREATE_ONLY,
  describe: {
    description: DESCRIPTION,
    inputs: [
      { name: 'label', type: 'string', required: true, description: INPUTS.label },
      { name: 'description', type: 'string', required: false, description: INPUTS.description },
      { name: 'colorToken', type: 'string', required: false, description: INPUTS.colorToken },
      { name: 'date', type: 'string', required: false, description: INPUTS.date },
      { ...TIMEZONE_INPUT, description: INPUTS.timezone },
    ],
  },
  execute: createAnnotation,
};
