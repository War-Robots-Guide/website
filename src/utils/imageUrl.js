/* global __IMAGE_VERSIONS__ */
const versions = __IMAGE_VERSIONS__;

export function versionedImageUrl(path) {
  const version = versions[path];
  return version ? `${path}?v=${version}` : path;
}
