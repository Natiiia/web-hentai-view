export const PROFILE_SELECTION = 'viewer-profile-id'
export interface ViewerProfile {
  id: string
  name: string
  themeMode?: import("../theme").ThemeMode
  inheritsLegacy?: boolean
}
export function selectedProfileId() {
  try {
    return localStorage.getItem(PROFILE_SELECTION) || ''
  } catch (_) {
    return ''
  }
}
export function profileHeaders(): Record<string, string> {
  const id = profileId()
  return id ? { 'X-Viewer-Profile': id } : {}
}
export function profileStorageKey(key: string) {
  const id = profileId()
  return id ? `${key}:person:${id}` : key
}
export function selectProfile(profile: ViewerProfile) {
  // Migrate legacy browser-only data once for the first person, never for another person.
  try {
    if (
      profile.inheritsLegacy &&
      !localStorage.getItem('viewer-legacy-migrated')
    ) {
      for (const key of [
        'galleryHistory',
        'search_histories',
        'comic_read_page_histories',
        'comic_config',
      ]) {
        const old = localStorage.getItem(key)
        const target = `${key}:person:${profile.id}`
        if (old && !localStorage.getItem(target))
          localStorage.setItem(target, old)
      }
      localStorage.setItem('viewer-legacy-migrated', profile.id)
    }
    localStorage.setItem(PROFILE_SELECTION, profile.id)
  } catch (_) {
    /* The current tab can still use the in-memory selection. */
  }
  activeProfile = profile.id
}
let activeProfile = ''
export function profileId() {
  return activeProfile || selectedProfileId()
}

export function removeProfileLocalData(id: string) {
  try {
    for (let index = localStorage.length - 1; index >= 0; index--) {
      const key = localStorage.key(index)
      if (key?.endsWith(':person:' + id)) localStorage.removeItem(key)
    }
  } catch (_) {}
}
