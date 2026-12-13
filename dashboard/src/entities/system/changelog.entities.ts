import { z } from 'zod';
import type { SupportedLanguages } from '@/constants/i18n';

export const CHANGELOG_ITEM_TYPES = ['new', 'improved', 'fixed'] as const;

export type ChangelogItemType = (typeof CHANGELOG_ITEM_TYPES)[number];

export const CHANGELOG_ITEM_LANGUAGES = ['en', 'da', 'nb', 'it'] as const satisfies readonly SupportedLanguages[];

const ChangelogItemTextSchema = z.strictObject({
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(320),
  details: z.array(z.string().trim().min(1)).min(1).max(6).optional(),
  imageAlt: z.string().trim().min(1).max(200).optional(),
});

export const ChangelogItemFileSchema = z
  .strictObject({
    type: z.enum(CHANGELOG_ITEM_TYPES),
    image: z
      .strictObject({
        src: z.string(),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      })
      .optional(),
    en: ChangelogItemTextSchema,
    da: ChangelogItemTextSchema,
    nb: ChangelogItemTextSchema,
    it: ChangelogItemTextSchema,
  })
  .superRefine((item, ctx) => {
    for (const language of CHANGELOG_ITEM_LANGUAGES) {
      if (Boolean(item.image) !== Boolean(item[language].imageAlt)) {
        ctx.addIssue({
          code: 'custom',
          path: [language, 'imageAlt'],
          message: item.image ? 'An item with an image needs imageAlt in every language' : 'imageAlt needs an image',
        });
      }
    }
  });

export type ChangelogItemFile = z.infer<typeof ChangelogItemFileSchema>;

export type ChangelogImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export type ChangelogItem = {
  id: string;
  type: ChangelogItemType;
  /** ISO time the item's PR merged */
  date: string;
  title: string;
  body: string;
  details?: readonly string[];
  image?: ChangelogImage;
};

export type ChangelogMetadata = {
  version: string;
  releasedAt: string;
  title: string;
  summary: string;
};

export type ChangelogContentBlock =
  | {
      type: 'text';
      body: string | readonly string[];
    }
  | {
      type: 'list';
      items: readonly string[];
    }
  | {
      type: 'image';
      src: string;
      alt: string;
      caption?: string;
      width: number;
      height: number;
    };

export type ChangelogSection = {
  id: string;
  title: string;
  blocks: readonly ChangelogContentBlock[];
};

/** A release entry from before items, kept as history */
export type ChangelogEntryData = {
  metadata: ChangelogMetadata;
  sections: readonly ChangelogSection[];
};

export type ChangelogRoundup = {
  id: string;
  date: string;
  title: string;
  summary: string;
  sections: readonly (ChangelogSection & { type: ChangelogItemType })[];
};

export type ChangelogFeedEntry = ({ kind: 'item' } & ChangelogItem) | ({ kind: 'roundup' } & ChangelogRoundup);

/** What's new gets the item fields it shows, or a roundup's title and summary */
export type WhatsNewEntry = {
  id: string;
  date: string;
  type?: ChangelogItemType;
  title: string;
  text: string;
  image?: ChangelogImage;
};
