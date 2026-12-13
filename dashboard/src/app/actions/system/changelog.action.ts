'use server';

import { z } from 'zod';
import { withUserAuth } from '@/auth/auth-actions';
import { getLatestChangelogDate } from '@/content/changelog';
import { setChangelogSeenAt } from '@/repositories/postgres/user.repository';
import { nextChangelogSeenAt, toSeenDate } from '@/utils/changelog';

export const markChangelogSeenAction = withUserAuth(async (user, shownUpTo: unknown) => {
  const seenAt = nextChangelogSeenAt(
    toSeenDate(user.changelogSeenAt),
    new Date(z.iso.datetime().parse(shownUpTo)),
    getLatestChangelogDate(),
  );
  if (seenAt) {
    await setChangelogSeenAt(user.id, seenAt);
  }
});
