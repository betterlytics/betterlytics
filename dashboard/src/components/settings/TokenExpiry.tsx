interface TokenExpiryProps {
  expiresAt: Date | null;
  // expiresAt as the list formats it
  formattedDate: string;
  // the list's own wording: Italian, for one, inflects it by what expires
  t: (key: 'neverExpires' | 'expires' | 'expired', values?: { date: string }) => string;
}

export function TokenExpiry({ expiresAt, formattedDate, t }: TokenExpiryProps) {
  if (expiresAt === null) return <span>{t('neverExpires')}</span>;
  if (expiresAt < new Date()) {
    return <span className='text-destructive font-medium'>{t('expired', { date: formattedDate })}</span>;
  }
  return <span>{t('expires', { date: formattedDate })}</span>;
}
