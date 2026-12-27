import bundled from '../../../public/art/stefano.webp';

// The original Studio import is byte-identical to the bundled portrait.
// Use Next's fingerprinted static URL only while the CMS hash matches.
export function portraitSource(photo: string) {
  return photo === '/art/stefano.webp' ||
    photo === process.env.BUNDLED_PORTRAIT_PATH
    ? bundled.src
    : photo;
}
