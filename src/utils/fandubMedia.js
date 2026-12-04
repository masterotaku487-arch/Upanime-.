const STUDIO_API = 'https://studio-proxy.masterotaku487.workers.dev'

const COVER_FIELDS = ['capa', 'capaEp', 'episodeCapa', 'animeCapa', 'poster', 'imagem', 'image', 'capaUrl', 'thumbnail', 'thumb']
const EPISODE_LINK_FIELDS = ['url', 'link', 'urlVideo', 'videoUrl', 'linkVideo', 'urlAssistir', 'linkAssistir', 'playerUrl', 'embedUrl', 'youtubeUrl', 'assistir']

function mediaUrl(value) {
  let url = String(value || '').trim()
  if (!url) return ''
  if (/^(data:image\/|blob:)/i.test(url)) return url
  if (url.startsWith('//')) url = `https:${url}`
  if (/^\/?(api|media)\//i.test(url)) return `${STUDIO_API}${url.startsWith('/') ? '' : '/'}${url}`

  const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/i)
  if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w800`

  if (!/^https?:\/\//i.test(url) && /^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(url)) {
    url = `https://${url}`
  }
  return url.replace(/^http:\/\//i, 'https://')
}

function safeImageUrl(value) {
  const url = mediaUrl(value)
  if (/^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);/i.test(url) || /^blob:/i.test(url)) return url
  try {
    const parsed = new URL(url, window.location?.href || 'https://localhost/')
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : ''
  } catch {
    return ''
  }
}

export function imageCandidates(...values) {
  const flattened = values.flat(Infinity)
  return [...new Set(flattened.map(safeImageUrl).filter(Boolean))]
}

export function fanDubCoverCandidates(fanDub) {
  if (!fanDub) return []
  const episodeCover = Array.isArray(fanDub.listaEpisodios)
    ? fanDub.listaEpisodios
        .map(episode => episode && typeof episode === 'object'
          ? COVER_FIELDS.map(field => episode[field]).find(Boolean)
          : '')
        .find(Boolean)
    : ''

  return imageCandidates(
    fanDub.capa,
    fanDub.animeCapa,
    fanDub.poster,
    fanDub.imagem,
    fanDub.image,
    fanDub.capaUrl,
    episodeCover,
  )
}

export function episodeCoverCandidates(episode, fanDub) {
  const episodeCover = episode && typeof episode === 'object'
    ? COVER_FIELDS.map(field => episode[field]).filter(Boolean)
    : []
  return imageCandidates(episodeCover, fanDubCoverCandidates(fanDub))
}

export function handleImageFallback(event, candidates = []) {
  const image = event.currentTarget
  let alternatives = []
  try { alternatives = JSON.parse(image.dataset.fallbacks || '[]') } catch {}

  const next = alternatives.shift()
  if (next) {
    image.dataset.fallbacks = JSON.stringify(alternatives)
    image.src = next
    return
  }

  image.onerror = null
  image.style.display = 'none'
}

export function imageFallbackProps(candidates = []) {
  return {
    src: candidates[0] || undefined,
    'data-fallbacks': JSON.stringify(candidates.slice(1)),
    onError: handleImageFallback,
  }
}

export function episodeNumber(episode, index = 0) {
  const value = episode && typeof episode === 'object'
    ? (episode.numero ?? episode.ep ?? episode.episodio ?? episode.number ?? episode.n ?? episode.ordem)
    : null
  return String(value ?? index + 1).replace(/^ep(?:is[oó]dio)?\.?\s*/i, '').trim() || String(index + 1)
}

export function episodeTitle(episode, index = 0) {
  if (typeof episode === 'string') {
    return episodeUrl(episode) ? `Episódio ${index + 1}` : episode.trim() || `Episódio ${index + 1}`
  }
  const title = episode && typeof episode === 'object'
    ? (episode.titulo || episode.title || episode.nome || episode.name || episode.descricao || episode.description)
    : ''
  return String(title || `Episódio ${episodeNumber(episode, index)}`).trim()
}

export function episodeUrl(episode) {
  const raw = typeof episode === 'string'
    ? (/^(?:https?:\/\/|\/\/|\/|\.\/|\.\.\/)/i.test(episode.trim()) ? episode : '')
    : episode && typeof episode === 'object'
      ? EPISODE_LINK_FIELDS.map(field => episode[field]).find(Boolean)
      : ''
  let url = String(raw || '').trim()
  if (!url) return ''
  if (!/^(?:https?:\/\/|\/\/|\/|\.\/|\.\.\/)/i.test(url) && /^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(url)) {
    url = `https://${url}`
  }
  try {
    const parsed = new URL(url, window.location?.href || 'https://localhost/')
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : ''
  } catch {
    return ''
  }
}
