// src/components/Comments.jsx
import { useState, useEffect, useRef } from 'react'
import { FiHeart, FiTrash2, FiMessageCircle } from 'react-icons/fi'
import { useAuth } from '../context/AuthContext'
import {
  getComments, addComment, deleteComment,
  getLikes, addLike, removeLike,
  getCommentLikes, addCommentLike, removeCommentLike,
} from '../services/supabase'
import './Comments.css'

const NEKOS_BASE = 'https://nekos.best/api/v2'
const GIF_CATEGORIES = ['hug', 'pat', 'wave', 'blush', 'smile', 'happy', 'wink', 'nod', 'nope', 'handshake']

function timeAgo(ts) {
  const diff = Date.now() - new Date(ts).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)   return 'agora'
  if (m < 60)  return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24)  return `${h}h`
  return `${Math.floor(h / 24)}d`
}

function Badge({ isAdmin, isVip, isGuest }) {
  if (isAdmin) return <span className="cmnt-badge cmnt-badge-admin">⚡ ADM</span>
  if (isVip)   return <span className="cmnt-badge cmnt-badge-vip">💎 VIP</span>
  if (isGuest) return <span className="cmnt-badge cmnt-badge-guest">👤 Visitante</span>
  return null
}

function GifPicker({ onSelect, onClose }) {
  const [category, setCategory] = useState('hug')
  const [gifs, setGifs]         = useState([])
  const [loading, setLoading]   = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch(`${NEKOS_BASE}/${category}?amount=12`)
      .then(r => r.json())
      .then(d => setGifs(d.results || []))
      .catch(() => setGifs([]))
      .finally(() => setLoading(false))
  }, [category])

  return (
    <div className="gif-picker">
      <div className="gif-picker-header">
        <span>🎭 Escolha um GIF</span>
        <button onClick={onClose}>✕</button>
      </div>
      <div className="gif-categories">
        {GIF_CATEGORIES.map(c => (
          <button
            key={c}
            className={`gif-cat-btn ${category === c ? 'active' : ''}`}
            onClick={() => setCategory(c)}
          >{c}</button>
        ))}
      </div>
      <div className="gif-grid">
        {loading
          ? Array(12).fill(0).map((_, i) => <div key={i} className="gif-skeleton" />)
          : gifs.map((g, i) => (
              <img
                key={i} src={g.url} alt={g.anime_name || 'gif'}
                className="gif-item"
                onClick={() => onSelect(g.url)}
                loading="lazy"
              />
            ))
        }
      </div>
    </div>
  )
}

function CommentItem({ c, currentUserId, isAdmin, onDelete, onReply, onToggleLike, likes = [], isReply = false }) {
  const canDelete = isAdmin || c.user_id === currentUserId
  const liked = likes.some(item => item.user_id === currentUserId)

  return (
    <div className={`cmnt-item ${c.is_admin ? 'cmnt-admin-item' : ''} ${c.is_vip ? 'cmnt-vip-item' : ''}`}>
      <div className="cmnt-avatar-wrap">
        {c.avatar
          ? <img src={c.avatar} alt={c.name} className="cmnt-avatar" />
          : <div className="cmnt-avatar cmnt-avatar-default">{c.name[0]?.toUpperCase()}</div>
        }
      </div>
      <div className="cmnt-body">
        <div className="cmnt-meta">
          <span className="cmnt-name">{c.name}</span>
          <Badge isAdmin={c.is_admin} isVip={c.is_vip} isGuest={!c.is_admin && !c.is_vip && c.user_id?.startsWith('guest_')} />
          <span className="cmnt-time">{timeAgo(c.created_at)}</span>
        </div>
        {c.text && <p className="cmnt-text">{c.text}</p>}
        {c.gif_url && (
          <img src={c.gif_url} alt="gif" className="cmnt-gif" loading="lazy" />
        )}
        <div className="cmnt-actions">
          <button
            className={`cmnt-heart ${liked ? 'active' : ''}`}
            onClick={() => onToggleLike(c.id)}
            title={liked ? 'Remover coração' : 'Dar coração'}
            aria-label={liked ? 'Remover coração do comentário' : 'Dar coração no comentário'}
          >
            <FiHeart size={14} fill={liked ? 'currentColor' : 'none'} />
            {likes.length > 0 && <span>{likes.length}</span>}
          </button>
          {!isReply && (
            <button className="cmnt-reply-btn" onClick={() => onReply(c)}>
              <FiMessageCircle size={13} /> Responder
            </button>
          )}
          {canDelete && (
            <button className="cmnt-delete" onClick={() => onDelete(c.id, c.user_id)} title="Apagar">
              <FiTrash2 size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Comments({ animeId, ep = '1' }) {
  const { user, isVip, isAdmin, isGuest, promptGuest } = useAuth()
  const [comments, setComments] = useState([])
  const [likes,    setLikes]    = useState([])
  const [commentLikes, setCommentLikes] = useState([])
  const [text,     setText]     = useState('')
  const [gifUrl,   setGifUrl]   = useState('')
  const [replyTo,  setReplyTo]  = useState(null)
  const [showGif,  setShowGif]  = useState(false)
  const [loading,  setLoading]  = useState(true)
  const [sending,  setSending]  = useState(false)
  const [liked,    setLiked]    = useState(false)
  const textRef = useRef()

  useEffect(() => {
    loadData()
  }, [animeId, ep])

  useEffect(() => {
    if (user) setLiked(likes.some(l => l.user_id === user.id))
  }, [likes, user])

  const loadData = async () => {
    setLoading(true)
    const [cmts, lks] = await Promise.allSettled([
      getComments(animeId, ep),
      getLikes(animeId, ep),
    ])
    const loadedComments = cmts.status === 'fulfilled' ? cmts.value || [] : []
    setComments(loadedComments)
    setLikes(lks.status === 'fulfilled' ? lks.value || [] : [])
    try {
      setCommentLikes(await getCommentLikes(loadedComments.map(c => c.id)))
    } catch {
      setCommentLikes([])
    }
    setLoading(false)
  }

  const handleLike = async () => {
    if (!user) { promptGuest(); return }
    if (liked) {
      await removeLike(animeId, ep, user.id)
      setLikes(l => l.filter(x => x.user_id !== user.id))
    } else {
      await addLike(animeId, ep, user.id)
      setLikes(l => [...l, { user_id: user.id }])
    }
    setLiked(v => !v)
  }

  const handleSend = async () => {
    if (!user) { promptGuest(); return }
    if (!text.trim() && !gifUrl) return
    if (sending) return
    setSending(true)
    try {
      const comment = await addComment({
        anime_id: animeId,
        ep,
        user_id:  user.id,
        name:     user.name,
        avatar:   user.avatar || user.picture || '',
        text:     text.trim().slice(0, 500),
        gif_url:  gifUrl,
        is_vip:   isVip,
        is_admin: isAdmin,
        ...(replyTo ? { parent_comment_id: replyTo.id } : {}),
      })
      if (comment) {
        setComments(c => [comment, ...c])
        setText('')
        setGifUrl('')
        setShowGif(false)
        setReplyTo(null)
      }
    } catch (error) {
      console.error('[Comments] Falha ao enviar comentário:', error)
      alert('Não foi possível enviar. Tente novamente.')
    } finally {
      setSending(false)
    }
  }

  const handleDelete = async (id, userId) => {
    await deleteComment(id, isAdmin ? userId : user?.id)
    const removedIds = new Set([String(id), ...comments
      .filter(x => String(x.parent_comment_id) === String(id))
      .map(x => String(x.id))])
    setComments(c => c.filter(x => !removedIds.has(String(x.id))))
    setCommentLikes(c => c.filter(x => !removedIds.has(String(x.comment_id))))
    if (replyTo && removedIds.has(String(replyTo.id))) setReplyTo(null)
  }

  const handleReply = (comment) => {
    if (!user) { promptGuest(); return }
    setReplyTo(comment)
    setTimeout(() => textRef.current?.focus(), 0)
  }

  const handleCommentLike = async (commentId) => {
    if (!user) { promptGuest(); return }
    const id = String(commentId)
    const alreadyLiked = commentLikes.some(like => String(like.comment_id) === id && like.user_id === user.id)
    setCommentLikes(current => alreadyLiked
      ? current.filter(like => !(String(like.comment_id) === id && like.user_id === user.id))
      : [...current, { comment_id: id, user_id: user.id }])
    try {
      if (alreadyLiked) await removeCommentLike(id, user.id)
      else await addCommentLike(id, user.id)
    } catch (error) {
      setCommentLikes(current => alreadyLiked
        ? [...current, { comment_id: id, user_id: user.id }]
        : current.filter(like => !(String(like.comment_id) === id && like.user_id === user.id)))
      console.error('[Comments] Falha ao atualizar coração:', error)
      alert('Não foi possível atualizar o coração. Tente novamente.')
    }
  }

  const commentsById = new Map(comments.map(comment => [String(comment.id), comment]))
  const rootComments = comments.filter(comment =>
    !comment.parent_comment_id || !commentsById.has(String(comment.parent_comment_id))
  )
  const repliesFor = (commentId) => comments.filter(comment =>
    String(comment.parent_comment_id) === String(commentId)
  )
  const likesFor = (commentId) => commentLikes.filter(like =>
    String(like.comment_id) === String(commentId)
  )

  return (
    <div className="comments-wrap">
      {/* Header comentários + like */}
      <div className="comments-header">
        <h3 className="comments-title">💬 Comentários <span>({comments.length})</span></h3>
        <button className={`ep-like-btn ${liked ? 'liked' : ''}`} onClick={handleLike}>
          <FiHeart /> {likes.length > 0 && <span>{likes.length}</span>} {liked ? 'Curtido' : 'Curtir EP'}
        </button>
      </div>

      {/* Input de comentário */}
      <div className="cmnt-input-wrap">
        {user ? (
          <>
            {user.avatar || user.picture
              ? <img src={user.avatar || user.picture} className="cmnt-input-avatar" alt={user.name} />
              : <div className="cmnt-input-avatar cmnt-avatar-default">{user.name[0]?.toUpperCase()}</div>
            }
          </>
        ) : (
          <div className="cmnt-input-avatar cmnt-avatar-default">?</div>
        )}
        <div className="cmnt-input-box">
          {replyTo && (
            <div className="cmnt-reply-target">
              Respondendo a <strong>{replyTo.name}</strong>
              <button onClick={() => setReplyTo(null)} aria-label="Cancelar resposta">Cancelar</button>
            </div>
          )}
          <textarea
            ref={textRef}
            className="cmnt-textarea"
            placeholder={user ? (replyTo ? `Responder a ${replyTo.name}...` : 'Escreva um comentário...') : 'Entre para comentar...'}
            value={text}
            onChange={e => setText(e.target.value)}
            rows={2}
            maxLength={500}
            onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) handleSend() }}
          />
          {gifUrl && (
            <div className="cmnt-gif-preview">
              <img src={gifUrl} alt="gif selecionado" />
              <button onClick={() => setGifUrl('')}>✕</button>
            </div>
          )}
          <div className="cmnt-input-actions">
            <div className="cmnt-input-left">
              {(isVip || isAdmin) && (
                <button
                  className={`cmnt-gif-btn ${showGif ? 'active' : ''}`}
                  onClick={() => setShowGif(v => !v)}
                  title="Adicionar GIF (VIP)"
                >🎭 GIF</button>
              )}
              {!user && (
                <button className="cmnt-login-hint" onClick={promptGuest}>
                  👤 Entrar para comentar
                </button>
              )}
            </div>
            <button
              className="cmnt-send-btn"
              onClick={handleSend}
              disabled={sending || (!text.trim() && !gifUrl)}
            >
              {sending ? '...' : 'Enviar'}
            </button>
          </div>
          {showGif && (
            <GifPicker
              onSelect={url => { setGifUrl(url); setShowGif(false) }}
              onClose={() => setShowGif(false)}
            />
          )}
        </div>
      </div>

      {/* Lista de comentários */}
      <div className="cmnt-list">
        {loading
          ? Array(3).fill(0).map((_, i) => <div key={i} className="cmnt-skeleton" />)
          : comments.length === 0
            ? <p className="cmnt-empty">Seja o primeiro a comentar!</p>
            : rootComments.map(c => {
                const replies = repliesFor(c.id)
                return (
                  <div className="cmnt-thread" key={c.id}>
                    <CommentItem
                      c={c}
                      currentUserId={user?.id}
                      isAdmin={isAdmin}
                      likes={likesFor(c.id)}
                      onDelete={handleDelete}
                      onReply={handleReply}
                      onToggleLike={handleCommentLike}
                    />
                    {replies.length > 0 && (
                      <div className="cmnt-replies">
                        {replies.map(reply => (
                          <CommentItem
                            key={reply.id}
                            c={reply}
                            currentUserId={user?.id}
                            isAdmin={isAdmin}
                            likes={likesFor(reply.id)}
                            onDelete={handleDelete}
                            onToggleLike={handleCommentLike}
                            isReply
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
        }
      </div>
    </div>
  )
}
