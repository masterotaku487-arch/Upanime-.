// api/previa.js — cartão do link /fandub/<id>?ep=<n> no Discord, WhatsApp, Telegram etc.
// Só os robôs de prévia chegam aqui (ver vercel.json); as pessoas continuam vendo o site.
const WORKER = 'https://studio-proxy.masterotaku487.workers.dev'
const SITE = 'https://upanime-nine.vercel.app'

const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const absoluta = u => (!u || u.startsWith('data:')) ? '' : u.startsWith('/') ? WORKER + u : u

async function bannerDe(titulo) {
  try {
    const r = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query($t:String){Media(search:$t,type:ANIME){bannerImage coverImage{extraLarge}}}', variables: { t: titulo } }),
      signal: AbortSignal.timeout(4000),
    })
    const m = (await r.json())?.data?.Media
    return { banner: m?.bannerImage || '', capa: m?.coverImage?.extraLarge || '' }
  } catch {
    return { banner: '', capa: '' }
  }
}

export default async function handler(req, res) {
  const id = String(req.query.id || '')
  const ep = String(req.query.ep || '').slice(0, 10)
  let dub = null
  if (/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
    try {
      const r = await fetch(`${WORKER}/api/fanDubs/${id}`, { signal: AbortSignal.timeout(5000) })
      const d = (await r.json())?.fanDub
      if (d?.status === 'aprovado') dub = d
    } catch { /* sem o catálogo, vai o cartão genérico */ }
  }

  let titulo = 'Yona Fã-Dub', descricao = 'Animes dublados por fãs.', imagem = `${SITE}/logo.png`, grande = false
  if (dub) {
    const anime = dub.animeTitulo || dub.titulo
    const episodio = ep && (dub.listaEpisodios || []).find((e, i) => String(e?.numero ?? e?.ep ?? i + 1) === ep)
    const nomeEp = String(episodio?.titulo || '').trim()
    titulo = episodio ? `${anime} — Episódio ${ep}` : anime
    descricao = [nomeEp, dub.studioNome && `Dublado por ${String(dub.studioNome).trim()}`].filter(Boolean).join(' · ')
    const { banner, capa } = await bannerDe(anime)
    const propria = absoluta(dub.animeCapa || dub.capa)
    imagem = banner || capa || propria || imagem
    grande = Boolean(banner)
  }

  const url = `${SITE}/fandub/${encodeURIComponent(id)}${ep ? `?ep=${encodeURIComponent(ep)}` : ''}`
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=600')
  res.status(200).send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${esc(titulo)}</title>
<meta property="og:site_name" content="Yona Fã-Dub">
<meta property="og:type" content="video.episode">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:image" content="${esc(imagem)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="${grande ? 'summary_large_image' : 'summary'}">
<meta name="twitter:image" content="${esc(imagem)}">
<meta name="theme-color" content="#DE1212">
</head><body><a href="${esc(url)}">${esc(titulo)}</a></body></html>`)
}
