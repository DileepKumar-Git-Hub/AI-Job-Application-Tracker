export const stripHtml = (html = '') => {
  if (typeof html !== 'string') {
    return '';
  }

  const parsedDocument = new DOMParser().parseFromString(html, 'text/html');
  return parsedDocument.body.textContent || '';
};

export const safeExternalUrl = (value) => {
  if (typeof value !== 'string') {
    return '';
  }

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};

export const truncateText = (text = '', length = 120) => {
  const cleaned = stripHtml(text).trim();
  return cleaned.length > length ? `${cleaned.slice(0, length).trim()}...` : cleaned;
};
