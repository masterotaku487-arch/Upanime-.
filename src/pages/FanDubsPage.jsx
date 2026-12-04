import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FiStar } from 'react-icons/fi'
import { getAllFanDubLikeCounts, computeFanDubScore } from '../services/supabase'
import { fanDubCoverCandidates, imageFallbackProps } from '../utils/fandubMedia'
import './FanDubsPage.css'

const API = 'https://studio-proxy.masterotaku487.workers.dev'

const normalize = (s) =>
  (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

export default function FanDubsPage() {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [fanDubs, setFanDubs]   = useState([])
  const [studios, setStudios]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [studioFiltro, setStudioFiltro] = useState(sp.get('studio') || '')
  const generoFiltro = sp.get('genero') || ''
  const [busca, setBusca]       = useState('')
  const [likeCounts, setLikeCounts] = useState({})

  useEffect(() => {
    getAllFanDubLikeCounts().then(setLikeCounts)
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      fetch(`${API}/api/fanDubs${studioFiltro ? `?studio=${encodeURIComponent(studioFiltro)}` : ''}`)
        .then(r => { if (!r.ok) throw new Error(`Catálogo indisponível: ${r.status}`); return r.json() }),
      fetch(`${API}/api/studios`)
        .then(r => { if (!r.ok) throw new Error(`Estúdios indisponíveis: ${r.status}`); return r.json() })
        .catch(() => ({ studios: [] })),
    ]).then(([f, s]) => {
      if (!active) return
      setFanDubs(Array.isArray(f.fanDubs) ? f.fanDubs : [])
      setStudios(Array.isArray(s.studios) ? s.studios : [])
    }).catch(error => {
      console.error('[UpAnime] Falha ao carregar fandubs:', error)
      if (active) { setFanDubs([]); setStudios([]) }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [studioFiltro])

  const limparGenero = () => {
    const next = new URLSearchParams(sp)
    next.delete('genero')
    setSp(next)
  }

  const filtrados = fanDubs.filter(d =>
    (!busca || String(d.animeTitulo || '').toLowerCase().includes(busca.toLowerCase()) ||
      String(d.titulo || '').toLowerCase().includes(busca.toLowerCase())) &&
    (!generoFiltro || normalize(d.genero) === normalize(generoFiltro))
  )

  return (
    <div className="fandubs-page">
      <div className="fandubs-hero">
        <h1 className="fandubs-title">🎙️ Fan-Dubs</h1>
        <p className="fandubs-sub">Dublagens feitas com amor pela comunidade brasileira</p>
      </div>

      {generoFiltro && (
        <div className="genero-filter-tag">
          Gênero: <strong>{generoFiltro}</strong>
          <button onClick={limparGenero}>✕</button>
        </div>
      )}

      {/* Filtros */}
      <div className="fandubs-filters">
        <input className="fandubs-search" value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="🔍 Buscar anime ou fan-dub..." />
        <div className="studio-tabs">
          <div className={`studio-tab ${!studioFiltro ? 'active' : ''}`}
            onClick={() => { setStudioFiltro(''); setSp(generoFiltro ? { genero: generoFiltro } : {}) }}>
            Todos
          </div>
          {studios.map(s => (
            <div key={s.id} className={`studio-tab ${studioFiltro === s.id ? 'active' : ''}`}
              onClick={() => { setStudioFiltro(s.id); setSp(generoFiltro ? { studio: s.id, genero: generoFiltro } : { studio: s.id }) }}>
              {s.logo && <img src={s.logo} alt={s.nome} className="studio-tab-logo" />}
              {s.nome}
            </div>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="fandubs-loading">
          {[...Array(6)].map((_,i) => <div key={i} className="skeleton fandub-sk" />)}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="fandubs-empty">
          <div style={{fontSize:'3rem'}}>🎙️</div>
          <p>{generoFiltro ? `Nenhum fan-dub de ${generoFiltro} encontrado ainda.` : 'Nenhum fan-dub encontrado.'}</p>
        </div>
      ) : (
        <div className="fandubs-grid">
          {filtrados.map(d => {
            const rating = computeFanDubScore(likeCounts, d.id)
            const capas = fanDubCoverCandidates(d)
            return (
            <div key={d.id} className="fandub-card" onClick={() => nav(`/fandub/${d.id}`)}>
              <div className="fandub-capa-wrap">
                {capas.length
                  ? <img {...imageFallbackProps(capas)} alt={d.titulo || d.animeTitulo} className="fandub-capa" />
                  : <div className="fandub-no-capa" aria-label="Capa indisponível">{String(d.animeTitulo || 'FD').slice(0, 2).toUpperCase()}</div>}
                <div className="fandub-overlay" />
                <div className="fandub-badges">
                  <span className="fandub-badge-score"><FiStar size={10} /> {rating.score.toFixed(1)}</span>
                  <span className="fandub-badge-idioma">🇧🇷 {d.idioma}</span>
                  <span className="fandub-badge-qual">{d.qualidade}</span>
                </div>
                <div className="fandub-eps-badge">{d.episodios} EP{d.episodios>1?'S':''}</div>
              </div>
              <div className="fandub-info">
                <div className="fandub-anime">{d.animeTitulo}</div>
                <div className="fandub-nome">{d.titulo}</div>
                <div className="fandub-studio">
                  {d.studioLogo && <img src={d.studioLogo} alt={d.studioNome} className="fandub-studio-logo" />}
                  {d.studioNome}
                </div>
              </div>
            </div>
            )
          })}
        </div>
      )}

      {/* Banner para estúdios */}
      <div className="studio-cta" onClick={() => nav('/studio')}>
        <div className="studio-cta-icon">🎙️</div>
        <div>
          <div className="studio-cta-title">Você tem um estúdio de fan-dub?</div>
          <div className="studio-cta-sub">Cadastre-se e divulgue seu trabalho no UpAnime+</div>
        </div>
        <div className="studio-cta-arrow">›</div>
      </div>
    </div>
  )
}
