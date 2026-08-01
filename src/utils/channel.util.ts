export function extractChannelName(input: string): string {

  const trimmed = input.trim();


  const match = trimmed.match(/(?:https?:\/\/)?(?:www\.)?t\.me\/([^\/?#]+)/);
  if (match) {
    return match[1];
  }

  return trimmed.replace(/^@/, '');
}