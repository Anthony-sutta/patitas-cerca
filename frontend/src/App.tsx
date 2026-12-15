import { ChangeEvent, ReactNode, useEffect, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMapEvents } from 'react-leaflet'
import { api, getToken, setToken } from './lib/api'
import ApiModules from './pages/ApiModules'
import heroImage from './assets/patitas-cerca-hero.png'

type Screen = 'reports' | 'match' | 'adoptions' | 'requests' | 'account' | 'market' | 'dashboard' | 'admin' | 'auth' | 'moderation' | 'api'
type Role = 'citizen' | 'vet' | 'mod' | 'admin'
type IconName = 'bell' | 'check' | 'chevron' | 'clock' | 'copy' | 'eye' | 'filter' | 'heart' | 'home' | 'map' | 'menu' | 'package' | 'paw' | 'phone' | 'pin' | 'plus' | 'search' | 'shield' | 'sparkles' | 'star' | 'store' | 'user' | 'vet' | 'x'
type ApiReport = {
  id: number
  tipo: 'perdida' | 'encontrada'
  especie: string
  raza: string | null
  color: string | null
  tamano: string | null
  descripcion: string
  fotos: string[]
  fecha: string
  latitud: number
  longitud: number
  estado: string
  motivo_cierre: string | null
  activa: boolean
  desactivado_en: string | null
  creador?: { id: number; name: string; email: string }
}
type NearbyData = {
  reports: ApiReport[]
  veterinarians: { id: number; nombre: string; direccion: string; latitud: number; longitud: number }[]
}

const CUSCO_CENTER: [number, number] = [-13.532, -71.967]
type UserLocation = { latitude: number; longitude: number }

function Icon({ name, size = 18, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  const paths: Record<IconName, ReactNode> = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    copy: <><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></>,
    filter: <path d="M4 6h16M7 12h10M10 18h4" />,
    heart: <path d="M20.8 5.8a5.4 5.4 0 0 0-7.6 0L12 7l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 22l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z" />,
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15M15 6v15" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    package: <><path d="m21 8-9 5-9-5 9-5 9 5Z" /><path d="m3 8 9 5 9-5v10l-9 5-9-5V8Z" /><path d="M12 13v10" /></>,
    paw: <><ellipse cx="12" cy="15.5" rx="5.5" ry="4.2" /><circle cx="6" cy="9" r="2" /><circle cx="10" cy="6" r="2" /><circle cx="14.5" cy="6" r="2" /><circle cx="18" cy="9.5" r="2" /></>,
    phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
    sparkles: <><path d="m12 3 1.2 4.2L17 9l-3.8 1.8L12 15l-1.2-4.2L7 9l3.8-1.8L12 3Z" /><path d="m19 15 .6 2.1 1.9.9-1.9.9L19 21l-.6-2.1-1.9-.9 1.9-.9L19 15Z" /></>,
    star: <path d="m12 2.8 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9L6.4 20l1.1-6.2L3 9.4l6.2-.9L12 2.8Z" />,
    store: <><path d="M4 10v10h16V10M3 4h18l-2 6H5L3 4Z" /><path d="M9 20v-6h6v6" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    vet: <><path d="M12 3v18M3 12h18" /><circle cx="12" cy="12" r="9" /></>,
    x: <path d="m6 6 12 12M18 6 6 18" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

const pets = [
  { name: 'Milo', type: 'PERDIDA', image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=700&q=85', breed: 'Golden retriever', size: 'Mediano', color: 'Dorado', zone: 'San Blas', time: 'Hace 2 horas', match: 2 },
  { name: 'Luna', type: 'ENCONTRADA', image: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=700&q=85', breed: 'Mestiza', size: 'Pequeña', color: 'Atigrado', zone: 'Wanchaq', time: 'Hace 5 horas', match: 0 },
  { name: 'Toby', type: 'PERDIDA', image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=700&q=85', breed: 'Mestizo', size: 'Mediano', color: 'Negro y café', zone: 'Magisterio', time: 'Ayer, 18:40', match: 1 },
  { name: 'Sin nombre', type: 'ENCONTRADA', image: 'https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=700&q=85', breed: 'Siamés', size: 'Pequeño', color: 'Crema', zone: 'Centro histórico', time: 'Ayer, 12:15', match: 3 },
]

const adoptionPets = [
  { name: 'Killa', age: '2 años', size: 'Mediana', image: 'https://images.unsplash.com/photo-1518717758536-85ae29035b6d?auto=format&fit=crop&w=700&q=85', tags: ['Cariñosa', 'Tranquila'], status: 'DISPONIBLE' },
  { name: 'Coco', age: '8 meses', size: 'Pequeño', image: 'https://images.unsplash.com/photo-1596854407944-bf87f6fdd49e?auto=format&fit=crop&w=700&q=85', tags: ['Juguetón', 'Sociable'], status: 'DISPONIBLE' },
  { name: 'Benji', age: '4 años', size: 'Grande', image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=700&q=85', tags: ['Leal', 'Activo'], status: 'DISPONIBLE' },
  { name: 'Mía', age: '1 año', size: 'Pequeña', image: 'https://images.unsplash.com/photo-1574144611937-0df059b5ef3e?auto=format&fit=crop&w=700&q=85', tags: ['Curiosa', 'Dulce'], status: 'ADOPTADA' },
]

const products = [
  { name: 'Alimento Natural Andino 3 kg', clinic: 'VetVida San Blas', price: 'S/ 68.90', rating: '4.9', reviews: 48, sponsored: true, image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=600&q=85' },
  { name: 'Arnés ergonómico ajustable', clinic: 'Clínica Vet Sur', price: 'S/ 45.00', rating: '4.8', reviews: 34, sponsored: true, image: 'https://images.unsplash.com/photo-1601758174114-e711c0cbaa69?auto=format&fit=crop&w=600&q=85' },
  { name: 'Cama nube lavable', clinic: 'Patitas Cusco', price: 'S/ 89.00', rating: '4.7', reviews: 21, sponsored: false, image: 'https://images.unsplash.com/photo-1567612529009-afe25813c0a2?auto=format&fit=crop&w=600&q=85' },
  { name: 'Kit de higiene dental', clinic: 'Centro Animal', price: 'S/ 32.50', rating: '4.6', reviews: 19, sponsored: false, image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=600&q=85' },
]

const roleLabel: Record<Role, string> = { citizen: 'Ciudadano', vet: 'Veterinaria', mod: 'Moderador', admin: 'Administrador' }
const closeReasons = ['Reencuentro', 'Mascota encontrada', 'Reporte inválido', 'Duplicado']
const closeReasonValues: Record<string, string> = {
  'Reencuentro': 'reencuentro',
  'Mascota encontrada': 'mascota encontrada',
  'Reporte inválido': 'reporte invalido',
  'Duplicado': 'duplicado'
}
const closeReasonLabels: Record<string, string> = Object.fromEntries(
  Object.entries(closeReasonValues).map(([label, value]) => [value, label])
)
const MODERATION_RETENTION_MS = 48 * 60 * 60 * 1000

function isWithinModerationWindow(deactivatedAt: string | null | undefined) {
  return Boolean(deactivatedAt && Date.now() < new Date(deactivatedAt).getTime() + MODERATION_RETENTION_MS)
}

function moderationDeletionDate(deactivatedAt: string | null | undefined) {
  return deactivatedAt
    ? new Date(new Date(deactivatedAt).getTime() + MODERATION_RETENTION_MS).toLocaleString('es-PE')
    : null
}

function reportStatusLabel(report: ApiReport) {
  if (!report.activa) return 'Desactivado por administración'
  if (report.estado !== 'cerrado') return report.estado.charAt(0).toUpperCase() + report.estado.slice(1)
  const reason = report.motivo_cierre ? closeReasonLabels[report.motivo_cierre] : null
  return reason ? `Cerrado · ${reason}` : 'Cerrado'
}

function reportWasFound(report: ApiReport) {
  return report.estado === 'cerrado'
    && ['mascota encontrada', 'reencuentro'].includes(report.motivo_cierre ?? '')
}

function reportBadgeLabel(report: ApiReport) {
  if (report.estado === 'cerrado') return reportWasFound(report) ? 'ENCONTRADA' : 'CERRADO'
  return report.tipo === 'perdida' ? 'PERDIDA' : 'ENCONTRADA'
}

function reportBadgeClass(report: ApiReport) {
  if (report.estado === 'cerrado') return reportWasFound(report) ? 'found' : 'closed'
  return report.tipo === 'perdida' ? 'lost' : 'found'
}

function flash(set: (text: string) => void, text: string) { set(text); setTimeout(() => set(''), 3800) }

function Logo({ onClick }: { onClick: () => void }) {
  return <button type="button" className="logo" onClick={onClick} aria-label="Ir al inicio de Patitas Cerca"><span className="logo-mark"><Icon name="paw" size={20} /></span><span>Patitas<b>Cerca</b></span></button>
}

function Header({ screen, navigate, role, onCreate, onLogout, location, radiusKm, locating, locationError, onLocate }: {
  screen: Screen
  navigate: (screen: Screen) => void
  role: Role | null
  onCreate: () => void
  onLogout: () => void
  location: UserLocation | null
  radiusKm: number
  locating: boolean
  locationError: string
  onLocate: () => void
}) {
  type NotificationView = { id: number; message: string; read: boolean; createdAt: string }
  const [bell, setBell] = useState(false)
  const [notifications, setNotifications] = useState<NotificationView[]>([])
  const [notificationError, setNotificationError] = useState('')
  useEffect(() => {
    let active = true
    if (!role) {
      setNotifications([])
      return () => { active = false }
    }
    api<{ data: NotificationView[] }>('/notifications')
      .then(result => { if (active) { setNotifications(result.data); setNotificationError('') } })
      .catch(cause => { if (active) setNotificationError(cause instanceof Error ? cause.message : 'No se pudieron cargar las notificaciones') })
    return () => { active = false }
  }, [role])
  async function markNotificationRead(notification: NotificationView) {
    if (notification.read) return
    try {
      await api(`/notifications/${notification.id}/read`, { method: 'PATCH' })
      setNotifications(current => current.map(item => item.id === notification.id ? { ...item, read: true } : item))
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'No se pudo actualizar la notificación')
    }
  }
  async function markAllNotificationsRead() {
    try {
      await api('/notifications/read-all', { method: 'PATCH' })
      setNotifications(current => current.map(item => ({ ...item, read: true })))
      setNotificationError('')
    } catch (cause) {
      setNotificationError(cause instanceof Error ? cause.message : 'No se pudieron actualizar las notificaciones')
    }
  }
  const links: { label: string; screen: Screen }[] = [
    { label: 'Reportes', screen: 'reports' }, { label: 'Adopciones', screen: 'adoptions' }, { label: 'Veterinarias y productos', screen: 'market' },
  ]
  if (role === 'citizen') links.push({ label: 'Mis solicitudes', screen: 'requests' })
  if (role === 'citizen') links.push({ label: 'Mi cuenta', screen: 'account' })
  if (role === 'vet') links.push({ label: 'Mi panel', screen: 'dashboard' })
  if (role === 'mod') links.push({ label: 'Moderación', screen: 'moderation' })
  if (role === 'admin') links.push({ label: 'Administración', screen: 'admin' }, { label: 'Moderación', screen: 'moderation' })
  if (role === 'admin') links.push({ label: 'Estado API', screen: 'api' })
  return (
    <header className="header">
      <Logo onClick={() => navigate('reports')} />
      <nav>{links.map(link => <button key={link.label} className={screen === link.screen ? 'active' : ''} onClick={() => navigate(link.screen)}>{link.label}</button>)}</nav>
      <div className="header-actions">
        <button type="button" className="location-pill" onClick={onLocate} disabled={locating} aria-label="Usar mi ubicación actual" title="Usar mi ubicación actual">
          <Icon name="pin" size={15} /><span>{locating ? 'Ubicando…' : location ? 'Mi ubicación' : 'Cusco, Perú'}</span><i>•</i><small>Radio {radiusKm} km</small><Icon name="chevron" size={12} />
        </button>
        {locationError && <span className="location-feedback" role="status">{locationError}</span>}
        {role !== 'mod' && role !== 'admin' && <button className="primary small" onClick={onCreate}><Icon name="plus" size={16} /> Crear reporte</button>}
        {role && <div className="notif-wrap"><button className="filter-icon" onClick={() => setBell(!bell)} aria-label="Notificaciones"><Icon name="bell" size={17} />{notifications.some(item => !item.read) && <i className="notif-dot" />}</button>{bell && <div className="notif-panel"><div className="notif-heading"><b>Notificaciones</b>{notifications.some(item => !item.read) && <button onClick={markAllNotificationsRead}>Marcar leídas</button>}</div>{notificationError && <p className="form-error" role="alert">{notificationError}</p>}{notifications.length === 0 && !notificationError && <p className="empty">No tienes notificaciones nuevas.</p>}{notifications.map(item => <button className={`notif-item ${item.read ? 'read' : ''}`} key={item.id} onClick={() => markNotificationRead(item)}>{item.message}<small>{new Date(item.createdAt).toLocaleString('es-PE')}</small></button>)}</div>}</div>}
        <button className="profile-button" onClick={() => role ? onLogout() : navigate('auth')}><Icon name="user" size={17} /><span>{role ? `${roleLabel[role]} · Salir` : 'Iniciar sesión'}</span></button>
      </div>
    </header>
  )
}

function resizeReportPhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Usa una imagen JPG, PNG o WebP.'))
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error('Cada foto debe pesar menos de 10 MB antes de comprimirla.'))
  }
  return createImageBitmap(file).then(bitmap => {
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      throw new Error('No se pudo procesar la foto en este navegador.')
    }
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const dataUrl = canvas.toDataURL('image/jpeg', 0.76)
    if (dataUrl.length > 600_000) throw new Error('La foto sigue siendo muy pesada; elige una imagen más pequeña.')
    return dataUrl
  })
}

function defaultReportDate() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function CreateReport({ close, onCreated, report }: { close: () => void; onCreated: () => void; report?: ApiReport }) {
  const [type, setType] = useState<'perdida' | 'encontrada'>(() => report?.tipo ?? 'perdida')
  const [species, setSpecies] = useState(report?.especie ?? '')
  const [breed, setBreed] = useState(report?.raza ?? '')
  const [color, setColor] = useState(report?.color ?? '')
  const [size, setSize] = useState(report?.tamano ?? '')
  const [description, setDescription] = useState(report?.descripcion ?? '')
  const [date, setDate] = useState(() => report ? `${report.fecha}T12:00` : defaultReportDate())
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(() =>
    report ? { latitude: report.latitud, longitude: report.longitud } : null
  )
  const [photos, setPhotos] = useState<string[]>(report?.fotos ?? [])
  const [processingPhotos, setProcessingPhotos] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const editing = Boolean(report)

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      p => setLocation({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => setError('No se pudo obtener la ubicación. Selecciónala en el mapa.'),
    )
  }
  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (photos.length + selected.length > 3) {
      setError('Puedes adjuntar hasta 3 fotos.')
      return
    }
    setProcessingPhotos(true)
    setError('')
    try {
      const resized = await Promise.all(selected.map(resizeReportPhoto))
      setPhotos(current => [...current, ...resized])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron procesar las fotos')
    } finally {
      setProcessingPhotos(false)
    }
  }
  async function submit() {
    if (!location) { setError('Selecciona una ubicación en el mapa o usa tu ubicación.'); return }
    if (photos.length === 0) { setError('Adjunta al menos una foto del animal.'); return }
    setSaving(true)
    setError('')
    try {
      await api(report ? `/reports/${report.id}` : '/reports', {
        method: report ? 'PUT' : 'POST',
        body: JSON.stringify({
          tipo: type,
          especie: species,
          raza: breed || null,
          color: color || null,
          tamano: size || null,
          descripcion: description,
          fecha: date,
          latitud: location.latitude,
          longitud: location.longitude,
          fotos: photos
        })
      })
      setDone(true)
      onCreated()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el reporte')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={close}><div className="contact-modal wide report-modal" onMouseDown={e => e.stopPropagation()}>
      <button className="modal-close" onClick={close}><Icon name="x" /></button>
      {done ? <>
        <span className="modal-icon"><Icon name="check" /></span><h2>{editing ? 'Reporte actualizado' : 'Reporte creado'}</h2>
        <p className="modal-lead">{editing ? 'Guardamos los cambios de tu reporte.' : <>Quedó en estado <b>abierto</b>. Buscaremos coincidencias automáticamente y te avisaremos por notificación.</>}</p>
        <button className="primary modal-action" onClick={close}>Entendido</button>
      </> : <>
        <p className="eyebrow">{editing ? 'EDITAR REPORTE' : 'NUEVO REPORTE'}</p><h2>{editing ? 'Actualizar reporte' : 'Reportar una mascota'}</h2>
        <div className="seg">{(['perdida', 'encontrada'] as const).map(t => <button key={t} className={type === t ? 'active' : ''} onClick={() => setType(t)}>{t === 'perdida' ? 'La perdí' : 'La encontré'}</button>)}</div>
        <div className="form-grid">
          <label className="form-field"><span>Especie</span><div><input value={species} onChange={e => setSpecies(e.target.value)} placeholder="Perro, gato…" required /></div></label>
          <label className="form-field"><span>Raza</span><div><input value={breed} onChange={e => setBreed(e.target.value)} placeholder="Ej. Mestizo" /></div></label>
          <label className="form-field"><span>Color</span><div><input value={color} onChange={e => setColor(e.target.value)} placeholder="Ej. Dorado" /></div></label>
          <label className="form-field"><span>Tamaño</span><div><input value={size} onChange={e => setSize(e.target.value)} placeholder="Pequeño, mediano, grande" /></div></label>
        </div>
        <label className="form-field textarea-field"><span>Descripción y señas</span><div><textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Collar azul, mancha en la oreja…" maxLength={2000} /></div></label>
        <label className="form-field"><span>Fecha y hora</span><div><input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} /></div></label>
        <label className="form-field photo-field"><span>Fotos del animal (obligatorio, hasta 3)</span><div className="photo-input"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={processingPhotos || photos.length >= 3} onChange={addPhotos} /><small>{processingPhotos ? 'Optimizando fotos…' : 'Se reducirán para que el reporte cargue rápido.'}</small></div></label>
        {photos.length > 0 && <div className="report-photo-previews">{photos.map((photo, index) => <div className="report-photo-preview" key={`${index}-${photo.slice(0, 30)}`}><img src={photo} alt={`Foto ${index + 1} del animal`} /><button type="button" aria-label={`Quitar foto ${index + 1}`} onClick={() => setPhotos(current => current.filter((_, photoIndex) => photoIndex !== index))}><Icon name="x" size={14} /></button></div>)}</div>}
        <button type="button" className="link-btn" onClick={locate}>Usar mi ubicación actual</button>
        <div className="report-location-picker">
          <MapContainer center={location ? [location.latitude, location.longitude] : CUSCO_CENTER} zoom={13} scrollWheelZoom>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <LocationClickHandler onSelect={setLocation} />
            {location && <CircleMarker center={[location.latitude, location.longitude]} radius={9} pathOptions={{ color: '#0f766e', fillOpacity: 0.8 }} />}
          </MapContainer>
        </div>
        {location && <small className="hint">Ubicación seleccionada: {location.latitude.toFixed(2)}, {location.longitude.toFixed(2)}</small>}
        <small className="privacy-note"><Icon name="shield" size={12} />Otros usuarios verán solo una zona aproximada. La ubicación exacta la ven tú y los moderadores.</small>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary modal-action" disabled={saving || processingPhotos || !species.trim() || !date || photos.length === 0} onClick={submit}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Publicar reporte'}</button>
      </>}
    </div></div>
  )
}

function LocationClickHandler({ onSelect }: { onSelect: (point: { latitude: number; longitude: number }) => void }) {
  useMapEvents({
    click(event) {
      onSelect({ latitude: event.latlng.lat, longitude: event.latlng.lng })
    }
  })
  return null
}

function Reports({ openMatch, refreshVersion, role, onReportChanged, userLocation, radiusKm, locating, onRadiusChange, onLocate }: {
  openMatch: () => void
  refreshVersion: number
  role: Role | null
  onReportChanged: () => void
  userLocation: UserLocation | null
  radiusKm: number
  locating: boolean
  onRadiusChange: (radius: number) => void
  onLocate: () => void
}) {
  const [status, setStatus] = useState('Todos')
  const [speciesFilter, setSpeciesFilter] = useState('')
  const [sizeFilter, setSizeFilter] = useState('')
  const [colorFilter, setColorFilter] = useState('')
  const [dateOrder, setDateOrder] = useState<'newest' | 'oldest'>('newest')
  const [reports, setReports] = useState<ApiReport[]>([])
  const [myReportIds, setMyReportIds] = useState<Set<number>>(() => new Set())
  const [nearby, setNearby] = useState<NearbyData>({ reports: [], veterinarians: [] })
  const [editingReport, setEditingReport] = useState<ApiReport | null>(null)
  const [closingReport, setClosingReport] = useState<ApiReport | null>(null)
  const [locationReport, setLocationReport] = useState<ApiReport | null>(null)
  const [closeReason, setCloseReason] = useState('')
  const [closeError, setCloseError] = useState('')
  const [closeSaving, setCloseSaving] = useState(false)
  const [showGeneralMap, setShowGeneralMap] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ownerError, setOwnerError] = useState('')
  const [nearbyError, setNearbyError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api<{ data: ApiReport[] }>('/reports')
      .then(result => { if (active) setReports(result.data) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los reportes') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refreshVersion])
  useEffect(() => {
    let active = true
    if (!role) {
      setMyReportIds(new Set())
      setOwnerError('')
      return () => { active = false }
    }
    api<{ data: ApiReport[] }>('/reports/mine')
      .then(result => { if (active) setMyReportIds(new Set(result.data.map(report => report.id))) })
      .catch(reason => {
        if (active) setOwnerError(reason instanceof Error ? reason.message : 'No se pudieron consultar tus reportes')
      })
    return () => { active = false }
  }, [role, refreshVersion])
  useEffect(() => {
    let active = true
    if (!showGeneralMap || locating) return () => { active = false }
    const center = userLocation
      ? [userLocation.latitude, userLocation.longitude]
      : CUSCO_CENTER
    const query = new URLSearchParams({
      latitude: String(center[0]),
      longitude: String(center[1]),
      radiusMeters: String(radiusKm * 1000)
    })
    api<{ data: NearbyData }>(`/locations/nearby?${query}`)
      .then(result => {
        if (active) {
          setNearby(result.data)
          setNearbyError('')
        }
      })
      .catch(reason => {
        if (active) setNearbyError(reason instanceof Error ? reason.message : 'No se pudo consultar el mapa')
      })
    return () => { active = false }
  }, [showGeneralMap, radiusKm, refreshVersion, userLocation, locating])
  const speciesOptions = [...new Set(reports.map(report => report.especie.trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'es'))
  const sizeOptions = [...new Set(reports.map(report => report.tamano?.trim()).filter((value): value is string => Boolean(value)))]
    .sort((left, right) => left.localeCompare(right, 'es'))
  const colorOptions = [...new Set(reports.map(report => report.color?.trim()).filter((value): value is string => Boolean(value)))]
    .sort((left, right) => left.localeCompare(right, 'es'))
  const filteredReports = reports.filter(report => {
    const reportIsFound = report.tipo === 'encontrada' || reportWasFound(report)
    const matchesStatus = status === 'Todos'
      || (status === 'Perdidas' ? report.tipo === 'perdida' && !reportWasFound(report) : reportIsFound)
    const matchesSpecies = !speciesFilter || report.especie.toLocaleLowerCase('es') === speciesFilter.toLocaleLowerCase('es')
    const matchesSize = !sizeFilter || report.tamano?.toLocaleLowerCase('es') === sizeFilter.toLocaleLowerCase('es')
    const matchesColor = !colorFilter || report.color?.toLocaleLowerCase('es') === colorFilter.toLocaleLowerCase('es')
    return matchesStatus && matchesSpecies && matchesSize && matchesColor
  })
  const visibleReports = filteredReports.sort((left, right) => {
    const difference = new Date(`${left.fecha}T12:00:00`).getTime() - new Date(`${right.fecha}T12:00:00`).getTime()
    return dateOrder === 'newest' ? -difference : difference
  })
  const mapCenter: [number, number] = userLocation
    ? [userLocation.latitude, userLocation.longitude]
    : CUSCO_CENTER
  const hasActiveFilters = status !== 'Todos' || Boolean(speciesFilter || sizeFilter || colorFilter) || dateOrder !== 'newest'
  function toggleGeneralMap() {
    const open = !showGeneralMap
    setShowGeneralMap(open)
    if (open && !userLocation && !locating) onLocate()
  }
  async function closeReport() {
    if (!closingReport || !closeReason) return
    setCloseSaving(true)
    setCloseError('')
    try {
      const result = await api<{ data: ApiReport }>(`/reports/${closingReport.id}/close`, {
        method: 'PATCH',
        body: JSON.stringify({ motivo: closeReasonValues[closeReason] })
      })
      setReports(current => current.map(report => report.id === closingReport.id ? result.data : report))
      setClosingReport(null)
      setCloseReason('')
      onReportChanged()
    } catch (reason) {
      setCloseError(reason instanceof Error ? reason.message : 'No se pudo cerrar el reporte')
    } finally {
      setCloseSaving(false)
    }
  }
  return (
    <div className="page reports-page">
      <section className="reports-intro">
        <div><p className="eyebrow">REPORTES EN CUSCO</p><h1>Ayudemos a que vuelvan a casa</h1><p>Reportes recientes cerca de ti. La ubicación se muestra de forma aproximada para proteger a la comunidad.</p></div>
        
      </section>
      <div className="filterbar">
        <div className="status-tabs">{['Todos', 'Perdidas', 'Encontradas'].map(item => <button key={item} onClick={() => setStatus(item)} className={status === item ? 'active' : ''}>{item}</button>)}</div>
        <label className="filter-select"><select aria-label="Filtrar por especie" value={speciesFilter} onChange={event => setSpeciesFilter(event.target.value)}><option value="">Especie: Todas</option>{speciesOptions.map(option => <option key={option} value={option}>{option}</option>)}</select><Icon name="chevron" size={12} /></label>
        <label className="filter-select"><select aria-label="Filtrar por tamaño" value={sizeFilter} onChange={event => setSizeFilter(event.target.value)}><option value="">Tamaño: Todos</option>{sizeOptions.map(option => <option key={option} value={option}>{option}</option>)}</select><Icon name="chevron" size={12} /></label>
        <label className="filter-select"><select aria-label="Filtrar por color" value={colorFilter} onChange={event => setColorFilter(event.target.value)}><option value="">Color: Todos</option>{colorOptions.map(option => <option key={option} value={option}>{option}</option>)}</select><Icon name="chevron" size={12} /></label>
        <label className="filter-select"><select aria-label="Ordenar por fecha" value={dateOrder} onChange={event => setDateOrder(event.target.value as 'newest' | 'oldest')}><option value="newest">Fecha: Recientes</option><option value="oldest">Fecha: Antiguas</option></select><Icon name="chevron" size={12} /></label>
        {showGeneralMap && <div className="distance"><span>Distancia</span><input type="range" min="1" max="20" value={radiusKm} onChange={event => onRadiusChange(Number(event.target.value))} /><b>{radiusKm} km</b></div>}
        <button className="filter-icon" type="button" aria-label="Limpiar filtros" title="Limpiar filtros" disabled={!hasActiveFilters} onClick={() => { setStatus('Todos'); setSpeciesFilter(''); setSizeFilter(''); setColorFilter(''); setDateOrder('newest') }}><Icon name={hasActiveFilters ? 'x' : 'filter'} size={17} /></button>
      </div>
      <div className={`split-view ${showGeneralMap ? 'with-map' : ''}`}>
        <div className="pet-results">
          <div className="result-heading"><div><p><b>{visibleReports.length} reportes</b> disponibles</p><span>Información actualizada</span></div><button className="general-map-toggle" onClick={toggleGeneralMap}><Icon name="map" size={14} />{showGeneralMap ? 'Ocultar mapa' : 'Ver mapa general'}</button></div>
          {loading && <p className="empty">Cargando reportes…</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          {ownerError && <p className="form-error" role="alert">{ownerError}</p>}
          {!loading && !error && visibleReports.length === 0 && <p className="empty">{hasActiveFilters ? 'No hay reportes que coincidan con los filtros seleccionados.' : 'Todavía no hay reportes para mostrar.'}</p>}
          <div className="pet-grid">
            {visibleReports.map(report =>
              <article className="pet-card" key={report.id}>
                <div className="pet-image"><button type="button" className="pet-image-open-map" onClick={() => setLocationReport(report)} aria-label={`Ver la ubicación aproximada de ${report.especie} en el mapa`}>{report.fotos[0] ? <img src={report.fotos[0]} alt={`Foto de ${report.especie}`} /> : <div className="pet-image-placeholder"><Icon name="paw" size={30} /><span>Sin foto</span></div>}<span className={`status ${reportBadgeClass(report)}`}>{reportBadgeLabel(report)}</span><span className="photo-map-label"><Icon name="map" size={13} />Ver mapa</span></button></div>
                <div className="pet-card-body">
                  <div className="pet-title"><h3>{report.especie}</h3><span>{new Date(`${report.fecha}T12:00:00`).toLocaleDateString('es-PE')}</span></div>
                  <p className="traits">{report.raza ?? 'Raza no especificada'}<i />{report.tamano ?? 'Tamaño no especificado'}<i />{report.color ?? 'Color no especificado'}</p>
                  <div className="privacy"><Icon name="shield" size={13} /><span><b>{report.latitud.toFixed(2)}, {report.longitud.toFixed(2)}</b> · Zona aproximada</span></div>
                  <button type="button" className="view-location-button" onClick={() => setLocationReport(report)}><Icon name="map" size={13} />Ver ubicación aproximada</button>
                  {report.descripcion && <p>{report.descripcion}</p>}
                  {report.estado === 'coincidencia' && <button className="match-pill" onClick={openMatch}><Icon name="sparkles" size={14} />Ver posibles coincidencias<Icon name="chevron" size={12} /></button>}
                  {myReportIds.has(report.id) && report.estado !== 'cerrado' && <div className="report-card-actions"><button className="outline-button" onClick={() => setEditingReport(report)}>Editar reporte</button><button className="danger-outline" onClick={() => { setClosingReport(report); setCloseReason(''); setCloseError('') }}>Cerrar reporte</button></div>}
                </div>
              </article>
            )}
          </div>
        </div>
        {showGeneralMap && <div className="map-panel">
          <MapContainer key={`${mapCenter[0]}-${mapCenter[1]}`} center={mapCenter} zoom={13} scrollWheelZoom>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {userLocation && <CircleMarker center={[userLocation.latitude, userLocation.longitude]} radius={9} pathOptions={{ color: '#2563eb', fillOpacity: 0.9 }}>
              <Popup>Tu ubicación actual</Popup>
            </CircleMarker>}
            {nearby.reports.map(report => <CircleMarker key={`report-${report.id}`} center={[report.latitud, report.longitud]} radius={8} pathOptions={{ color: report.tipo === 'perdida' ? '#ef705e' : '#0f766e', fillOpacity: 0.8 }}>
              <Popup>{report.especie} · {report.tipo === 'perdida' ? 'Perdida' : 'Encontrada'}</Popup>
            </CircleMarker>)}
            {nearby.veterinarians.map(vet => <CircleMarker key={`vet-${vet.id}`} center={[vet.latitud, vet.longitud]} radius={6} pathOptions={{ color: '#2563eb', fillOpacity: 0.9 }}>
              <Popup>{vet.nombre}<br />{vet.direccion}</Popup>
            </CircleMarker>)}
          </MapContainer>
          {locating && <p className="map-error" role="status">Obteniendo tu ubicación actual…</p>}
          {nearbyError && <p className="map-error" role="status">{nearbyError}</p>}
          <div className="map-legend"><span><i className="lost-dot" />Perdida</span><span><i className="found-dot" />Encontrada</span><span><i className="vet-dot" />Veterinaria</span></div>
        </div>}
      </div>
      {locationReport && <div className="modal-backdrop" onMouseDown={() => setLocationReport(null)}><div className="contact-modal report-location-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={() => setLocationReport(null)} aria-label="Cerrar mapa"><Icon name="x" /></button>
        <p className="eyebrow">UBICACIÓN APROXIMADA</p><h2>{locationReport.especie} · {locationReport.tipo === 'perdida' ? 'Perdida' : 'Encontrada'}</h2>
        <p className="modal-lead">El marcador señala una zona aproximada para proteger la ubicación exacta del animal.</p>
        <div className="report-location-map">
          <MapContainer key={locationReport.id} center={[locationReport.latitud, locationReport.longitud]} zoom={13} scrollWheelZoom={false}>
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <CircleMarker center={[locationReport.latitud, locationReport.longitud]} radius={22} pathOptions={{ color: locationReport.tipo === 'perdida' ? '#ef705e' : '#0f766e', fillOpacity: 0.28 }}>
              <Popup>{locationReport.especie} · zona aproximada, no es un punto exacto</Popup>
            </CircleMarker>
          </MapContainer>
        </div>
        <small className="privacy-note"><Icon name="shield" size={12} />La ubicación mostrada está aproximada por privacidad.</small>
        <button className="primary modal-action" onClick={() => setLocationReport(null)}>Volver a los reportes</button>
      </div></div>}
      {editingReport && <CreateReport key={editingReport.id} report={editingReport} close={() => setEditingReport(null)} onCreated={() => { setEditingReport(null); onReportChanged() }} />}
      {closingReport && <div className="modal-backdrop" onMouseDown={() => setClosingReport(null)}><div className="contact-modal close-report-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={() => setClosingReport(null)}><Icon name="x" /></button>
        <p className="eyebrow">CERRAR REPORTE</p><h2>{closingReport.especie}</h2><p className="modal-lead">Elige un motivo para cerrar el reporte. Esta acción no se puede deshacer.</p>
        <div className="reason-list">{closeReasons.map(reason => <button type="button" key={reason} className={closeReason === reason ? 'selected' : ''} onClick={() => setCloseReason(reason)}>{reason}</button>)}</div>
        {closeError && <p className="form-error" role="alert">{closeError}</p>}
        <button className="primary modal-action" disabled={closeSaving || !closeReason} onClick={closeReport}>{closeSaving ? 'Cerrando…' : 'Confirmar cierre'}</button>
      </div></div>}
    </div>
  )
}

function MapPin({ className, type }: { className: string; type: 'lost' | 'found' }) {
  return <button className={`pet-pin ${className} ${type}`}><Icon name="paw" size={18} /></button>
}

function MatchScreen({ back, role }: { back: () => void; role: Role | null }) {
  const [closing, setClosing] = useState(false)
  const [reason, setReason] = useState('')
  const [result, setResult] = useState('')
  const isMod = role === 'mod' || role === 'admin'
  const canClose = role === 'citizen' || isMod
  return (
    <div className="page match-page">
      <button className="back-link" onClick={back}>← Volver a reportes</button>
      <div className="match-header"><div><span className="kicker"><Icon name="sparkles" size={14} /> COINCIDENCIA SUGERIDA</span><h1>¿Podrían ser la misma mascota?</h1><p>Puntaje calculado por especie, raza, color, tamaño, distancia y cercanía de fechas.</p></div><div className="score-ring"><b>92%</b><span>Coincidencia</span></div></div>
      <div className="comparison">
        <ReportCompare type="PERDIDA" name="Milo" image={pets[0].image} date="Hoy, 10:35" zone="San Blas" />
        <div className="comparison-center"><span>VS</span><div className="distance-line"><i /><b>1.2 km</b><i /></div><small>de distancia</small></div>
        <ReportCompare type="ENCONTRADA" name="Sin identificar" image="https://images.unsplash.com/photo-1558788353-f76d92427f16?auto=format&fit=crop&w=800&q=85" date="Hoy, 12:10" zone="Recoleta" />
      </div>
      <div className="match-traits">
        <div><p>Características que coinciden</p><div className="tag-row">{['Raza similar', 'Color dorado', 'Tamaño mediano', 'Zona cercana'].map(tag => <span key={tag}><Icon name="check" size={13} />{tag}</span>)}</div></div>
        {isMod
          ? <div className="match-actions"><button className="ghost" onClick={() => setResult('Coincidencia descartada')}>Descartar</button><button className="primary" onClick={() => setResult('Coincidencia validada')}><Icon name="check" size={17} /> Validar coincidencia</button></div>
          : <p className="mod-note"><Icon name="shield" size={14} /> Un moderador validará o descartará esta coincidencia. Recibirás una notificación.</p>}
      </div>
      {result && <div className="result-banner"><Icon name="check" size={16} />{result}</div>}
      {canClose && <div className="owner-actions"><div><Icon name="shield" /><p><b>Cierre de reporte</b><span>Solo el creador del reporte o un moderador puede cerrarlo. Se exige un motivo.</span></p></div><button className="danger-outline" onClick={() => setClosing(true)}>Cerrar reporte</button></div>}
      {closing && <div className="modal-backdrop" onMouseDown={() => setClosing(false)}><div className="contact-modal" onMouseDown={e => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setClosing(false)}><Icon name="x" /></button>
        <p className="eyebrow">CERRAR REPORTE</p><h2>¿Cuál es el motivo?</h2>
        <div className="reason-list">{closeReasons.map(r => <button key={r} className={reason === r ? 'selected' : ''} onClick={() => setReason(r)}>{r}</button>)}</div>
        <button className="primary modal-action" disabled={!reason} onClick={() => { setResult(`Reporte cerrado · motivo: ${reason}`); setClosing(false) }}>Confirmar cierre</button>
      </div></div>}
    </div>
  )
}

function ReportCompare({ type, name, image, date, zone }: { type: string; name: string; image: string; date: string; zone: string }) {
  return <article className="compare-card"><div className="compare-image"><img src={image} alt="" /><span className={`status ${type === 'PERDIDA' ? 'lost' : 'found'}`}>{type}</span></div><div className="compare-info"><h2>{name}</h2><p><Icon name="clock" size={14} />{date}</p><p><Icon name="pin" size={14} />{zone}, Cusco</p><hr /><dl><div><dt>Raza</dt><dd>Golden retriever</dd></div><div><dt>Color</dt><dd>Dorado claro</dd></div><div><dt>Tamaño</dt><dd>Mediano</dd></div><div><dt>Detalle</dt><dd>Collar azul</dd></div></dl></div></article>
}

type ApiAdoption = {
  id: number
  name: string | null
  species: string
  breed: string | null
  size: string | null
  description: string | null
  adoptionStatus: string
  createdAt: string
}

type AdminAdoption = ApiAdoption & {
  publisher: { id: number; name: string; email: string } | null
  moderationBlockedAt?: string | null
}

type AdoptionRequest = {
  id: number
  note: string | null
  status: string
  applicant: { phone: string | null }
}

function Adoptions({ role, goLogin, refreshVersion, initialView = 'available' }: { role: Role | null; goLogin: () => void; refreshVersion: number; initialView?: 'available' | 'mine' }) {
  const [pets, setPets] = useState<ApiAdoption[]>([])
  const [myPets, setMyPets] = useState<ApiAdoption[]>([])
  const [view, setView] = useState<'available' | 'mine'>(initialView)
  const [contact, setContact] = useState<ApiAdoption | null>(null)
  const [reportTarget, setReportTarget] = useState<ApiAdoption | null>(null)
  const [reviewPet, setReviewPet] = useState<ApiAdoption | null>(null)
  const [editingPet, setEditingPet] = useState<ApiAdoption | null>(null)
  const [receivedRequests, setReceivedRequests] = useState<AdoptionRequest[]>([])
  const [reviewLoading, setReviewLoading] = useState(false)
  const [myPetsLoading, setMyPetsLoading] = useState(false)
  const [decisionLoading, setDecisionLoading] = useState(false)
  const [listingSaving, setListingSaving] = useState(false)
  const [reportSaving, setReportSaving] = useState(false)
  const [savingPetId, setSavingPetId] = useState<number | null>(null)
  const [sent, setSent] = useState<number[]>([])
  const [publishing, setPublishing] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [speciesFilter, setSpeciesFilter] = useState('')
  const [sizeFilter, setSizeFilter] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'name'>('newest')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [reportDetails, setReportDetails] = useState('')
  const [reportError, setReportError] = useState('')
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('')
  const [breed, setBreed] = useState('')
  const [size, setSize] = useState('')
  const [description, setDescription] = useState('')
  useEffect(() => {
    let active = true
    api<{ data: ApiAdoption[] }>('/adoptions')
      .then(result => { if (active) setPets(result.data) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las adopciones') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refreshVersion])
  useEffect(() => {
    let active = true
    if (view !== 'mine' || !role) return () => { active = false }
    setMyPetsLoading(true)
    setError('')
    api<{ data: ApiAdoption[] }>('/adoptions/mine')
      .then(result => { if (active) setMyPets(result.data) })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar tus publicaciones')
      })
      .finally(() => { if (active) setMyPetsLoading(false) })
    return () => { active = false }
  }, [view, role, refreshVersion])
  function showMyPets() {
    if (!role) { goLogin(); return }
    setView('mine')
  }
  async function openReceivedRequests(pet: ApiAdoption) {
    setReviewPet(pet)
    setReviewLoading(true)
    setError('')
    try {
      const result = await api<{ data: AdoptionRequest[] }>(`/adoptions/${pet.id}/requests`)
      setReceivedRequests(result.data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las postulaciones')
      setReviewPet(null)
    } finally {
      setReviewLoading(false)
    }
  }
  async function decide(requestId: number, decision: 'APPROVE' | 'REJECT') {
    if (!reviewPet) return
    setDecisionLoading(true)
    setError('')
    try {
      await api(`/adoptions/requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision })
      })
      const [requestsResult, petsResult, availableResult] = await Promise.all([
        api<{ data: AdoptionRequest[] }>(`/adoptions/${reviewPet.id}/requests`),
        api<{ data: ApiAdoption[] }>('/adoptions/mine'),
        api<{ data: ApiAdoption[] }>('/adoptions')
      ])
      setReceivedRequests(requestsResult.data)
      setMyPets(petsResult.data)
      setPets(availableResult.data)
      setReviewPet(petsResult.data.find(pet => pet.id === reviewPet.id) ?? reviewPet)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo resolver la postulación')
    } finally {
      setDecisionLoading(false)
    }
  }
  async function apply() {
    if (!contact) return
    if (!role) { goLogin(); return }
    if (role !== 'citizen') { setError('Solo las cuentas de ciudadano pueden postular.'); return }
    try {
      await api(`/adoptions/${contact.id}/requests`, {
        method: 'POST',
        body: JSON.stringify({ note: note || null })
      })
      setSent(current => [...current, contact.id])
      setContact(null)
      setNote('')
      flash(setMsg, `Postulación enviada para ${contact.name ?? contact.species}.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo enviar la solicitud')
    }
  }
  function startReport(pet: ApiAdoption) {
    if (!role) { goLogin(); return }
    setReportDetails('')
    setReportError('')
    setReportTarget(pet)
  }
  async function submitFalseListingReport() {
    if (!reportTarget) return
    const details = reportDetails.trim()
    if (details.length < 10) {
      setReportError('Describe el motivo con al menos 10 caracteres.')
      return
    }

    setReportSaving(true)
    setReportError('')
    try {
      await api(`/adoptions/${reportTarget.id}/reports`, {
        method: 'POST',
        body: JSON.stringify({ details })
      })
      setPets(current => current.filter(pet => pet.id !== reportTarget.id))
      setReportTarget(null)
      setReportDetails('')
      flash(setMsg, 'Denuncia enviada. La publicación se ocultó mientras se revisa.')
    } catch (reason) {
      setReportError(reason instanceof Error ? reason.message : 'No se pudo enviar la denuncia')
    } finally {
      setReportSaving(false)
    }
  }
  function startEditing(pet: ApiAdoption) {
    setName(pet.name ?? '')
    setSpecies(pet.species)
    setBreed(pet.breed ?? '')
    setSize(pet.size ?? '')
    setDescription(pet.description ?? '')
    setError('')
    setEditingPet(pet)
  }
  function closeListingForm() {
    setPublishing(false)
    setEditingPet(null)
    setError('')
  }
  async function saveListing() {
    setListingSaving(true)
    setError('')
    try {
      const payload = {
        name: name || null,
        species: species.trim(),
        breed: breed || null,
        size: size || null,
        description: description || null
      }
      if (editingPet) {
        const result = await api<{ data: ApiAdoption }>(`/adoptions/${editingPet.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        })
        setMyPets(current => current.map(pet => pet.id === editingPet.id ? result.data : pet))
        setPets(current => current.map(pet => pet.id === editingPet.id ? result.data : pet))
        flash(setMsg, 'Publicación actualizada correctamente.')
      } else {
        const result = await api<{ data: ApiAdoption }>('/adoptions', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
        setPets(current => [result.data, ...current])
        if (view === 'mine') setMyPets(current => [result.data, ...current])
        flash(setMsg, 'Mascota publicada con estado disponible.')
      }
      setPublishing(false)
      setEditingPet(null)
      setName('')
      setSpecies('')
      setBreed('')
      setSize('')
      setDescription('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la publicación')
    } finally {
      setListingSaving(false)
    }
  }
  async function withdraw(pet: ApiAdoption) {
    if (pet.adoptionStatus !== 'AVAILABLE') return
    if (!window.confirm(`¿Retirar la publicación de ${pet.name ?? pet.species}?`)) return
    setSavingPetId(pet.id)
    setError('')
    try {
      await api(`/adoptions/${pet.id}`, { method: 'DELETE' })
      setMyPets(current => current.map(item => item.id === pet.id ? { ...item, adoptionStatus: 'WITHDRAWN' } : item))
      setPets(current => current.filter(item => item.id !== pet.id))
      flash(setMsg, 'Publicación retirada; ya no aparece entre las mascotas disponibles.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo retirar la publicación')
    } finally {
      setSavingPetId(null)
    }
  }
  const speciesOptions = [...new Set(pets.map(pet => pet.species.trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'es'))
  const sizeOptions = [...new Set(pets.map(pet => pet.size?.trim()).filter((value): value is string => Boolean(value)))]
    .sort((left, right) => left.localeCompare(right, 'es'))
  const search = searchTerm.toLocaleLowerCase('es')
  const matchesSearch = (pet: ApiAdoption) =>
    [pet.name, pet.species, pet.breed, pet.size, pet.description]
      .filter(Boolean).join(' ').toLocaleLowerCase('es').includes(search)
  const visiblePets = pets
    .filter(pet => matchesSearch(pet)
      && (!speciesFilter || pet.species.toLocaleLowerCase('es') === speciesFilter.toLocaleLowerCase('es'))
      && (!sizeFilter || pet.size?.toLocaleLowerCase('es') === sizeFilter.toLocaleLowerCase('es')))
    .sort((left, right) => sortBy === 'name'
      ? (left.name ?? left.species).localeCompare(right.name ?? right.species, 'es')
      : new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
  const visibleMyPets = myPets.filter(matchesSearch)
  return (
    <div className="page directory-page">
      {msg && <div className="toast">{msg}</div>}{error && <div className="toast" role="alert">{error}</div>}
      <section className="page-hero"><div><p className="eyebrow">ADOPCIONES RESPONSABLES</p><h1>Tu próximo mejor amigo te espera</h1><p>Postula a una mascota y su publicador aprobará una sola solicitud.</p></div><form className="hero-search" onSubmit={event => { event.preventDefault(); setSearchTerm(searchInput.trim()) }}><Icon name="search" /><input type="search" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Buscar por nombre, raza, tamaño o especie" aria-label="Buscar mascotas en adopción" /><button type="submit" className="primary">Buscar</button></form><button className="primary" onClick={() => { if (!role) goLogin(); else { setError(''); setEditingPet(null); setPublishing(true) } }}><Icon name="plus" /> Publicar mascota</button></section>
      <div className="directory-toolbar"><div className="chip-row"><button className={view === 'available' ? 'active' : ''} onClick={() => setView('available')}>Disponibles</button>{role && <button className={view === 'mine' ? 'active' : ''} onClick={showMyPets}>Mis publicaciones</button>}</div>{view === 'available' && <div className="adoption-filters"><label className="adoption-filter"><select aria-label="Filtrar adopciones por especie" value={speciesFilter} onChange={event => setSpeciesFilter(event.target.value)}><option value="">Todas las especies</option>{speciesOptions.map(option => <option key={option} value={option}>{option}</option>)}</select><Icon name="chevron" size={12} /></label><label className="adoption-filter"><select aria-label="Filtrar adopciones por tamaño" value={sizeFilter} onChange={event => setSizeFilter(event.target.value)}><option value="">Todos los tamaños</option>{sizeOptions.map(option => <option key={option} value={option}>{option}</option>)}</select><Icon name="chevron" size={12} /></label><label className="adoption-filter"><select aria-label="Ordenar adopciones" value={sortBy} onChange={event => setSortBy(event.target.value === 'name' ? 'name' : 'newest')}><option value="newest">Más recientes</option><option value="name">Nombre A–Z</option></select><Icon name="chevron" size={12} /></label>{(searchTerm || speciesFilter || sizeFilter || sortBy !== 'newest') && <button className="adoption-clear" onClick={() => { setSearchInput(''); setSearchTerm(''); setSpeciesFilter(''); setSizeFilter(''); setSortBy('newest') }}>Limpiar</button>}</div>}</div>
      {view === 'available' && loading && <p className="empty">Cargando mascotas…</p>}
      {view === 'available' && !loading && pets.length === 0 && <p className="empty">No hay mascotas disponibles para adopción.</p>}
      {view === 'available' && !loading && pets.length > 0 && visiblePets.length === 0 && <p className="empty">No hay mascotas que coincidan con tu búsqueda y filtros.</p>}
      {view === 'available' && <div className="adoption-grid">{visiblePets.map((pet, index) => {
        const applied = sent.includes(pet.id)
        const petName = pet.name ?? pet.species
        return <article key={pet.id} className="adoption-card"><div className="adoption-image"><img src={adoptionPets[index % adoptionPets.length].image} alt={petName} /><span className="availability">DISPONIBLE</span><button><Icon name="heart" /></button></div><div className="adoption-body"><div><h3>{petName}</h3><span>{pet.species} · {pet.size ?? 'Tamaño no indicado'}</span></div><div className="tag-row">{pet.breed && <span>{pet.breed}</span>}</div><p>{pet.description ?? 'Una mascota busca un hogar responsable.'}</p><button disabled={applied || !role} className="outline-button" onClick={() => { setError(''); setContact(pet) }}>{applied ? 'Postulación enviada · pendiente' : 'Postular a la adopción'}</button><button type="button" className="adoption-report-button" onClick={() => startReport(pet)}>Reportar como falsa</button></div></article>
      })}</div>}
      {view === 'mine' && myPetsLoading && <p className="empty">Cargando tus publicaciones…</p>}
      {view === 'mine' && !myPetsLoading && myPets.length === 0 && <p className="empty">Aún no tienes publicaciones de adopción.</p>}
      {view === 'mine' && !myPetsLoading && myPets.length > 0 && visibleMyPets.length === 0 && <p className="empty">No hay publicaciones que coincidan con tu búsqueda.</p>}
      {view === 'mine' && !myPetsLoading && visibleMyPets.length > 0 && <div className="req-list adoption-manage-list">{visibleMyPets.map(pet => <article className="req-card adoption-manage-card" key={pet.id}><span className="req-avatar"><Icon name="heart" /></span><div className="req-info"><b>{pet.name ?? pet.species}</b><small>{pet.species} · {pet.size ?? 'Tamaño no indicado'} <span className={`adoption-status ${pet.adoptionStatus.toLowerCase()}`}>{pet.adoptionStatus === 'AVAILABLE' ? 'Disponible' : pet.adoptionStatus === 'ADOPTED' ? 'Adoptada' : pet.adoptionStatus === 'REVIEW_PENDING' ? 'En revisión por denuncia' : pet.adoptionStatus === 'BLOCKED' ? 'Bloqueada por moderación' : 'Retirada'}</span></small>{pet.description && <p>{pet.description}</p>}</div><div className="adoption-manage-actions"><button className="outline-button" disabled={pet.adoptionStatus !== 'AVAILABLE' || savingPetId === pet.id} onClick={() => startEditing(pet)}>Editar</button><button className="primary" disabled={savingPetId === pet.id} onClick={() => openReceivedRequests(pet)}>Ver postulaciones</button>{pet.adoptionStatus === 'AVAILABLE' && <button className="danger-outline" disabled={savingPetId === pet.id} onClick={() => withdraw(pet)}>{savingPetId === pet.id ? 'Retirando…' : 'Retirar'}</button>}</div></article>)}</div>}
      <div className="trust-note"><Icon name="shield" /><div><b>Adopciones con trazabilidad</b><p>Cada postulación queda registrada. El publicador solo ve tu número telefónico; tu correo y tu dirección no se comparten.</p></div></div>
      {contact && <div className="modal-backdrop" onMouseDown={() => setContact(null)}><div className="contact-modal" onMouseDown={e => e.stopPropagation()}><button className="modal-close" onClick={() => setContact(null)}><Icon name="x" /></button><span className="modal-icon"><Icon name="heart" filled /></span><p className="eyebrow">POSTULAR A LA ADOPCIÓN</p><h2>Postular a {contact.name ?? contact.species}</h2><p className="modal-lead">El publicador revisará las postulaciones. Solo se compartirá tu teléfono de cuenta.</p><label>Nota breve <i>(opcional)</i></label><textarea value={note} onChange={event => setNote(event.target.value)} placeholder={`Hola, me interesa adoptar a ${contact.name ?? contact.species}...`} /><button className="primary modal-action" onClick={apply}><Icon name="check" /> Enviar postulación</button><small className="privacy-note"><Icon name="shield" size={12} />No se comparte tu correo ni tu dirección.</small></div></div>}
      {reportTarget && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !reportSaving) setReportTarget(null) }}><form className="contact-modal wide" role="dialog" aria-modal="true" aria-labelledby="false-adoption-report-title" onSubmit={event => { event.preventDefault(); void submitFalseListingReport() }}><button type="button" className="modal-close" disabled={reportSaving} onClick={() => setReportTarget(null)} aria-label="Cerrar"><Icon name="x" /></button><span className="modal-icon"><Icon name="shield" /></span><p className="eyebrow">DENUNCIA DE ADOPCIÓN</p><h2 id="false-adoption-report-title">Reportar publicación falsa</h2><p className="modal-lead">Al enviar la denuncia, la publicación se ocultará de inmediato mientras un moderador la revisa. Solo se permite una denuncia por cuenta.</p><label className="modal-label" htmlFor="false-adoption-report-details">¿Por qué consideras que esta publicación es falsa?</label><textarea id="false-adoption-report-details" className="adoption-report-details" value={reportDetails} onChange={event => setReportDetails(event.target.value)} maxLength={500} placeholder="Explica brevemente qué información parece falsa…" required />{reportError && <p className="form-error" role="alert">{reportError}</p>}<button type="submit" className="primary modal-action" disabled={reportSaving}>{reportSaving ? 'Enviando…' : 'Enviar denuncia'}</button></form></div>}
      {reviewPet && <div className="modal-backdrop" onMouseDown={() => setReviewPet(null)}><div className="contact-modal" onMouseDown={event => event.stopPropagation()}><button className="modal-close" onClick={() => setReviewPet(null)}><Icon name="x" /></button><p className="eyebrow">POSTULACIONES RECIBIDAS</p><h2>{reviewPet.name ?? reviewPet.species}</h2>{reviewLoading && <p className="empty">Cargando postulaciones…</p>}{!reviewLoading && receivedRequests.length === 0 && <p className="empty">Todavía no hay postulaciones.</p>}<div className="req-list">{receivedRequests.map(request => <article className="req-card" key={request.id}><div className="req-info"><b>{request.status === 'PENDING' ? 'Pendiente' : request.status === 'APPROVED' ? 'Aprobada' : 'Rechazada'}</b><small>{request.applicant.phone ? <><Icon name="phone" size={12} /> {request.applicant.phone}</> : 'Teléfono no registrado'}</small>{request.note && <p>{request.note}</p>}</div>{request.status === 'PENDING' && <div className="req-actions"><button className="primary" disabled={decisionLoading} onClick={() => decide(request.id, 'APPROVE')}>Aprobar</button><button className="ghost" disabled={decisionLoading} onClick={() => decide(request.id, 'REJECT')}>Rechazar</button></div>}</article>)}</div>{error && <p className="form-error" role="alert">{error}</p>}</div></div>}
      {(publishing || editingPet) && <div className="modal-backdrop" onMouseDown={closeListingForm}><form className="contact-modal wide adoption-listing-modal" role="dialog" aria-modal="true" aria-labelledby="adoption-listing-title" onMouseDown={e => e.stopPropagation()} onSubmit={event => { event.preventDefault(); void saveListing() }}><button type="button" className="modal-close" onClick={closeListingForm}><Icon name="x" /></button><p className="eyebrow">{editingPet ? 'EDITAR PUBLICACIÓN' : 'PUBLICAR EN ADOPCIÓN'}</p><h2 id="adoption-listing-title">{editingPet ? `Editar ${editingPet.name ?? editingPet.species}` : 'Publicar mascota'}</h2><div className="form-grid">
        <label className="form-field"><span>Nombre</span><div><input value={name} onChange={event => setName(event.target.value)} placeholder="Ej. Killa" /></div></label>
        <label className="form-field"><span>Especie</span><div><input value={species} onChange={event => setSpecies(event.target.value)} placeholder="Perro, gato…" required /></div></label>
        <label className="form-field"><span>Raza</span><div><input value={breed} onChange={event => setBreed(event.target.value)} placeholder="Ej. Mestiza" /></div></label>
        <label className="form-field"><span>Tamaño</span><div><input value={size} onChange={event => setSize(event.target.value)} placeholder="Pequeño, mediano, grande" /></div></label>
      </div><label className="form-field textarea-field"><span>Descripción</span><div><textarea value={description} onChange={event => setDescription(event.target.value)} placeholder="Carácter, cuidados, vacunas…" maxLength={2000} /></div></label>{error && <p className="form-error" role="alert">{error}</p>}<small className="privacy-note"><Icon name="shield" size={12} />Se mostrará solo la zona aproximada. Tu teléfono se muestra únicamente a quien apruebes.</small><button type="submit" className="primary modal-action" disabled={listingSaving || !species.trim()}>{listingSaving ? 'Guardando…' : editingPet ? 'Guardar cambios' : 'Publicar'}</button></form></div>}
    </div>
  )
}

function Requests() {
  const [list, setList] = useState<{ id: number; note: string | null; status: string; pet: { name: string | null; species: string; publisher: { phone: string | null } | null } | null }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    api<{ data: typeof list }>('/adoptions/requests/me')
      .then(result => setList(result.data))
      .catch(reason => setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las solicitudes'))
      .finally(() => setLoading(false))
  }, [])
  return (
    <div className="page requests-page">
      <p className="eyebrow">ADOPCIONES</p><h1>Mis solicitudes</h1>
      <p className="req-sub">Puedes ver el estado de cada postulación. El teléfono del publicador se comparte solo después de la aprobación.</p>
      {loading && <p className="empty">Cargando solicitudes…</p>}{error && <p className="form-error" role="alert">{error}</p>}
      {!loading && list.length === 0 && !error && <p className="empty">Todavía no enviaste solicitudes de adopción.</p>}
      <div className="req-list">{list.map(r => <article className="req-card" key={r.id}>
        <span className="req-avatar"><Icon name="heart" /></span>
        <div className="req-info"><b>{r.pet?.name ?? r.pet?.species ?? 'Mascota'}</b>{r.note && <p>{r.note}</p>}{r.pet?.publisher?.phone && <small><Icon name="phone" size={12} /> {r.pet.publisher.phone}</small>}</div>
        <span className={`req-status ${r.status.toLowerCase()}`}>{r.status}</span>
      </article>)}</div>
    </div>
  )
}

function CitizenDashboard({ navigate, managePublications }: { navigate: (screen: Screen) => void; managePublications: () => void }) {
  type UserProfile = { id: number; name: string; email: string; phone: string | null; status: string }
  type AdoptionRequestView = {
    id: number
    note: string | null
    status: string
    pet: { name: string | null; species: string; publisher: { phone: string | null } | null } | null
  }
  const [user, setUser] = useState<UserProfile | null>(null)
  const [reports, setReports] = useState<ApiReport[]>([])
  const [adoptions, setAdoptions] = useState<ApiAdoption[]>([])
  const [requests, setRequests] = useState<AdoptionRequestView[]>([])
  const [section, setSection] = useState<'home' | 'profile' | 'reports' | 'adoptions' | 'requests'>('home')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [closeReport, setCloseReport] = useState<ApiReport | null>(null)
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadDashboard() {
    const [userResult, reportsResult, adoptionsResult, requestsResult] = await Promise.all([
      api<{ data: UserProfile }>('/users/me'),
      api<{ data: ApiReport[] }>('/reports/mine'),
      api<{ data: ApiAdoption[] }>('/adoptions/mine'),
      api<{ data: AdoptionRequestView[] }>('/adoptions/requests/me')
    ])
    setUser(userResult.data)
    setName(userResult.data.name)
    setPhone(userResult.data.phone ?? '')
    setReports(reportsResult.data)
    setAdoptions(adoptionsResult.data)
    setRequests(requestsResult.data)
  }

  useEffect(() => {
    loadDashboard()
      .catch(cause => setError(cause instanceof Error ? cause.message : 'No se pudo cargar tu cuenta'))
      .finally(() => setLoading(false))
  }, [])

  async function saveProfile() {
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: UserProfile }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone })
      })
      setUser(result.data)
      flash(setMessage, 'Perfil actualizado correctamente.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el perfil')
    } finally {
      setSaving(false)
    }
  }

  async function resolveReport() {
    if (!closeReport || !reason) return
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: ApiReport }>(`/reports/${closeReport.id}/close`, {
        method: 'PATCH',
        body: JSON.stringify({ motivo: reason })
      })
      setReports(current => current.map(report => report.id === closeReport.id ? result.data : report))
      setCloseReport(null)
      setReason('')
      flash(setMessage, result.data.motivo_cierre === 'mascota encontrada'
        ? 'Estado actualizado: mascota encontrada.'
        : result.data.motivo_cierre === 'reencuentro'
          ? 'Estado actualizado: mascota reunida con su familia.'
          : 'Reporte cerrado correctamente.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cerrar el reporte')
    } finally {
      setSaving(false)
    }
  }

  const nav: { id: typeof section; label: string; icon: IconName }[] = [
    { id: 'home', label: 'Resumen', icon: 'home' },
    { id: 'profile', label: 'Mi perfil', icon: 'user' },
    { id: 'reports', label: 'Mis reportes', icon: 'map' },
    { id: 'adoptions', label: 'Mis publicaciones', icon: 'heart' },
    { id: 'requests', label: 'Mis solicitudes', icon: 'clock' }
  ]

  return (
    <div className="dashboard-page account-dashboard">
      {message && <div className="toast">{message}</div>}
      <aside className="dash-sidebar">
        <Logo onClick={() => navigate('reports')} />
        <div className="clinic-profile"><span>{user?.name.slice(0, 2).toUpperCase() ?? 'US'}</span><div><b>{user?.name ?? 'Mi cuenta'}</b><small>Panel ciudadano</small></div></div>
        <nav>{nav.map(item => <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}><Icon name={item.icon} />{item.label}</button>)}</nav>
        <button className="back-community" onClick={() => navigate('reports')}><Icon name="chevron" size={14} /> Ir a la comunidad</button>
      </aside>
      <main className="dash-main">
        <header className="dash-top"><div><p>Espacio personal</p><h1>{nav.find(item => item.id === section)?.label}</h1></div><span className="dash-avatar">{user?.name.slice(0, 2).toUpperCase() ?? 'US'}</span></header>
        <div className="dash-content">
          {error && <p className="form-error" role="alert">{error}</p>}
          {loading && <p className="empty">Cargando tu información…</p>}
          {!loading && section === 'home' && user && !user.phone && <div className="mod-note profile-phone-note"><span>Para publicar o solicitar adopciones, primero registra un teléfono de contacto en tu perfil.</span><button className="outline-button" onClick={() => setSection('profile')}>Completar perfil</button></div>}
          {!loading && section === 'home' && <>
            <section className="account-welcome"><div><p className="eyebrow">HOLA, {user?.name.toUpperCase()}</p><h2>Tu actividad en Patitas Cerca</h2><p>Gestiona tus datos y mantén el seguimiento de tus reportes y adopciones.</p></div><button className="primary" onClick={() => navigate('adoptions')}>Explorar adopciones</button></section>
            <div className="account-stats"><button onClick={() => setSection('reports')}><span>Mis reportes</span><b>{reports.length}</b><small>Perdidas o encontradas</small></button><button onClick={() => setSection('adoptions')}><span>Publicaciones</span><b>{adoptions.length}</b><small>Mascotas en adopción</small></button><button onClick={() => setSection('requests')}><span>Solicitudes</span><b>{requests.length}</b><small>Postulaciones enviadas</small></button></div>
            <div className="dash-toolbar"><div><h2>Actividad reciente</h2><p>Información asociada a tu cuenta.</p></div></div>
            <div className="req-list">{[...reports.slice(0, 2).map(report => ({ id: `report-${report.id}`, title: `${report.tipo}: ${report.especie}`, detail: `Reporte · ${reportStatusLabel(report)}` })), ...requests.slice(0, 2).map(request => ({ id: `request-${request.id}`, title: request.pet?.name ?? request.pet?.species ?? 'Adopción', detail: `Postulación · ${request.status}` }))].map(item => <article className="req-card" key={item.id}><span className="req-avatar"><Icon name="paw" /></span><div className="req-info"><b>{item.title}</b><small>{item.detail}</small></div></article>)}</div>
          </>}
          {!loading && section === 'profile' && <section className="account-card"><p className="eyebrow">DATOS PERSONALES</p><h2>Mi perfil</h2><p className="req-sub">Tu teléfono es el único dato de contacto que se comparte en una postulación aprobada.</p><FormField label="Nombre completo" placeholder="Tu nombre" value={name} onChange={setName} />          <FormField label="Correo electrónico" placeholder="" value={user?.email ?? ''} readOnly /><FormField label="Teléfono" placeholder="Número de contacto" value={phone} onChange={setPhone} /><button className="primary" disabled={saving || !name.trim() || !phone.trim()} onClick={saveProfile}>{saving ? 'Guardando…' : 'Guardar cambios'}</button></section>}
          {!loading && section === 'reports' && <section><div className="dash-toolbar"><div><h2>Mis reportes</h2><p>Solo tú puedes cerrar tus reportes, indicando el motivo.</p></div><button className="primary" onClick={() => navigate('reports')}>Ver mapa</button></div>{reports.length === 0 ? <p className="empty">Todavía no has creado reportes.</p> : <div className="req-list">{reports.map(report => <article className="req-card citizen-report-card" key={report.id}><span className="req-avatar"><Icon name="map" /></span><div className="req-info"><b>{report.tipo}: {report.especie}</b><small><span>{new Date(`${report.fecha}T12:00:00`).toLocaleDateString('es-PE')}</span><span className={`citizen-report-status ${report.estado === 'cerrado' ? 'closed' : ''}`}>{reportStatusLabel(report)}</span></small><p>{report.descripcion}</p></div>{report.activa && report.estado !== 'cerrado' && <button className="outline-button report-close-button" onClick={() => { setReason(''); setCloseReport(report) }}>Cerrar reporte</button>}</article>)}</div>}</section>}
          {!loading && section === 'adoptions' && <section><div className="dash-toolbar"><div><h2>Mis publicaciones de adopción</h2><p>Administra tus anuncios, postulaciones y disponibilidad.</p></div><button className="primary" onClick={managePublications}>Gestionar publicaciones</button></div>{adoptions.length === 0 ? <p className="empty">Todavía no has publicado mascotas.</p> : <div className="req-list">{adoptions.map(pet => <article className="req-card" key={pet.id}><span className="req-avatar"><Icon name="heart" /></span><div className="req-info"><b>{pet.name ?? pet.species}</b><small>{pet.species} · {pet.adoptionStatus === 'AVAILABLE' ? 'Disponible' : pet.adoptionStatus === 'ADOPTED' ? 'Adoptada' : 'Retirada'}</small></div></article>)}</div>}</section>}
          {!loading && section === 'requests' && <section><div className="dash-toolbar"><div><h2>Mis solicitudes de adopción</h2><p>El teléfono del publicador solo se muestra si tu solicitud es aprobada.</p></div><button className="primary" onClick={() => navigate('adoptions')}>Buscar mascotas</button></div>{requests.length === 0 ? <p className="empty">Todavía no has enviado solicitudes.</p> : <div className="req-list">{requests.map(request => <article className="req-card" key={request.id}><span className="req-avatar"><Icon name="heart" /></span><div className="req-info"><b>{request.pet?.name ?? request.pet?.species ?? 'Mascota'}</b><small>{request.status}</small>{request.pet?.publisher?.phone && <p><Icon name="phone" size={12} /> {request.pet.publisher.phone}</p>}</div></article>)}</div>}</section>}
        </div>
      </main>
      {closeReport && <div className="modal-backdrop" onMouseDown={() => setCloseReport(null)}><div className="contact-modal" onMouseDown={event => event.stopPropagation()}><button className="modal-close" onClick={() => setCloseReport(null)}><Icon name="x" /></button><p className="eyebrow">CERRAR REPORTE</p><h2>{closeReport.especie}</h2>      <label className="form-field"><span>Motivo obligatorio</span><div><select value={reason} onChange={event => setReason(event.target.value)}><option value="">Selecciona el motivo</option>{closeReasons.map(item => <option key={item} value={item === 'Reporte inválido' ? 'reporte invalido' : item.toLowerCase()}>{item}</option>)}</select></div></label><button className="primary modal-action" disabled={saving || !reason} onClick={resolveReport}>{saving ? 'Cerrando…' : 'Confirmar cierre'}</button></div></div>}
    </div>
  )
}

type ProductView = {
  id: number
  name: string
  clinic: string
  price: string
  rating: string
  reviews: number
  sponsored: boolean
  image: string
}

function ProductCard({ product, onRate }: { product: ProductView; onRate: () => void }) {
  return <article className="product-card"><div className="product-image"><img src={product.image} alt="" />{product.sponsored && <span className="sponsored"><Icon name="star" filled size={11} /> Promocionado</span>}<button><Icon name="heart" size={18} /></button></div><div className="product-body"><p className="clinic-name">{product.clinic}</p><h3>{product.name}</h3><div className="rating"><Icon name="star" size={14} filled /><b>{product.rating}</b><span>({product.reviews} reseñas)</span></div><div className="product-footer"><strong>{product.price}</strong><button onClick={onRate}>Ver / Calificar</button></div></div></article>
}

function Market({ role }: { role: Role | null }) {
  const [catalog, setCatalog] = useState<ProductView[]>([])
  const [clinics, setClinics] = useState<{ id: number; name: string; address: string; phone: string }[]>([])
  const [rate, setRate] = useState<ProductView | null>(null)
  const [stars, setStars] = useState(0)
  const [saved, setSaved] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    api<{ data: { id: number; name: string; price: string; avgRating: number; ratingCount: number; promocionado: boolean; photos: { url: string }[]; vet: { id: number; businessName: string; address: string; phone: string } }[] }>('/products')
      .then(result => setCatalog(result.data.map((item, index) => ({
        id: item.id,
        name: item.name,
        clinic: item.vet.businessName,
        price: `S/ ${Number(item.price).toFixed(2)}`,
        rating: item.ratingCount ? item.avgRating.toFixed(1) : '—',
        reviews: item.ratingCount,
        sponsored: item.promocionado,
        image: item.photos[0]?.url ?? products[index % products.length].image
      }))))
      .catch(reason => setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los productos'))
    api<{ data: { id: number; businessName: string; address: string; phone: string }[] }>('/veterinarians')
      .then(result => setClinics(result.data.map(vet => ({
        id: vet.id,
        name: vet.businessName,
        address: vet.address,
        phone: vet.phone
      }))))
      .catch(reason => setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las veterinarias'))
  }, [])
  const featured = catalog.filter(product => product.sponsored)
  const organic = catalog.filter(product => !product.sponsored)
  function open(product: ProductView) { setRate(product); setStars(0); setSaved(''); setComment(''); setError('') }
  async function save() {
    if (!rate) return
    if (!role) { setError('Inicia sesión para calificar.'); return }
    try {
      await api(`/ratings/${rate.id}`, {
        method: 'POST',
        body: JSON.stringify({ score: stars, comment: comment || null })
      })
      setSaved('Calificación registrada.')
      const result = await api<{ data: { id: number; name: string; price: string; avgRating: number; ratingCount: number; promocionado: boolean; photos: { url: string }[]; vet: { businessName: string } }[] }>('/products')
      setCatalog(result.data.map((item, index) => ({
        id: item.id,
        name: item.name,
        clinic: item.vet.businessName,
        price: `S/ ${Number(item.price).toFixed(2)}`,
        rating: item.ratingCount ? item.avgRating.toFixed(1) : '—',
        reviews: item.ratingCount,
        sponsored: item.promocionado,
        image: item.photos[0]?.url ?? products[index % products.length].image
      })))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo registrar la calificación')
    }
  }
  return (
    <div className="page market-page">
      <section className="market-heading"><div><p className="eyebrow">CERCA DE TI</p><h1>Veterinarias y productos locales</h1><p>Cuida a tu mascota y apoya negocios de confianza en tu comunidad.</p></div><div className="market-search"><Icon name="search" /><input placeholder="Buscar veterinarias o productos" /></div></section>
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="clinic-section"><div className="section-title"><div><span className="title-icon"><Icon name="vet" /></span><h2>Veterinarias verificadas</h2></div></div><div className="clinic-grid">
        {clinics.map(clinic => <Clinic key={clinic.id} name={clinic.name} address={clinic.address} distance="Cusco" phone={clinic.phone} />)}
      </div></section>
      <section className="product-section"><div className="section-title"><div><h2>Productos para tu mascota</h2></div><div className="sort"><button>Mejor valorados <Icon name="chevron" size={11} /></button><button>Más cercanos <Icon name="chevron" size={11} /></button></div></div><div className="category-row">{['Todos', 'Alimentos', 'Accesorios', 'Higiene', 'Salud', 'Juguetes'].map((cat, i) => <button className={i === 0 ? 'active' : ''} key={cat}>{cat}</button>)}</div>
        <div className="featured-zone"><div className="featured-head"><span className="promo-tag"><Icon name="star" filled size={11} /> Promocionado</span><small>Zona destacada · los resultados orgánicos siguen visibles abajo</small></div><div className="product-grid">{featured.map(product => <ProductCard key={product.id} product={product} onRate={() => open(product)} />)}</div></div>
        <h3 className="organic-title">Resultados</h3>
        <div className="product-grid">{organic.map(product => <ProductCard key={product.id} product={product} onRate={() => open(product)} />)}</div>
      </section>
      {rate && <div className="modal-backdrop" onMouseDown={() => setRate(null)}><div className="contact-modal" onMouseDown={e => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setRate(null)}><Icon name="x" /></button>
        <p className="eyebrow">CALIFICAR PRODUCTO</p><h2>{rate.name}</h2><p className="modal-lead">{rate.clinic} · promedio actual {rate.rating} ({rate.reviews} reseñas)</p>
        {!role ? <p className="mod-note"><Icon name="shield" size={14} />Inicia sesión para calificar productos.</p> : <>
          <div className="stars">{[1, 2, 3, 4, 5].map(n => <button key={n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n} estrellas`}><Icon name="star" size={26} filled={n <= stars} /></button>)}</div>
          <label className="modal-label">Comentario <i>(opcional)</i></label><textarea value={comment} onChange={event => setComment(event.target.value)} placeholder="Cuéntanos tu experiencia…" />
          <button className="primary modal-action" disabled={!stars} onClick={save}>Guardar calificación</button>
          {saved && <div className="result-banner"><Icon name="check" size={16} />{saved}</div>}{error && <p className="form-error" role="alert">{error}</p>}
        </>}
      </div></div>}
    </div>
  )
}

function Clinic({ name, address, distance, phone }: { name: string; address: string; distance: string; phone: string }) {
  return <article className="clinic-card"><span className="clinic-icon"><Icon name="vet" /></span><div className="clinic-info"><div><h3>{name}</h3><Icon name="shield" size={16} /></div><p>{address}</p><small className="clinic-phone"><Icon name="phone" size={12} /> {phone}</small></div><div className="clinic-distance"><b>{distance}</b><button><Icon name="chevron" size={14} /></button></div></article>
}

type ModItem = { id: number; kind: string; title: string; detail: string; actions: string[] }
type ModLog = { id: number; action: string; entity: string; reason: string; createdAt: string; moderator: { name: string } }
const modTabs = ['Reportes', 'Coincidencias', 'Adopciones reportadas', 'Veterinarias', 'Pagos', 'Registro']

function Moderation({ onBack }: { onBack?: () => void }) {
  const [tab, setTab] = useState('Reportes')
  const [reason, setReason] = useState('')
  const [closeReason, setCloseReason] = useState('reporte invalido')
  const [items, setItems] = useState<ModItem[]>([])
  const [log, setLog] = useState<ModLog[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    async function load() {
      try {
        if (tab === 'Registro') {
          const result = await api<{ data: { items: ModLog[] } }>('/moderation/logs?limit=50')
          if (active) setLog(result.data.items)
          return
        }
        let result: ModItem[] = []
        if (tab === 'Reportes') {
          const response = await api<{ data: ApiReport[] }>('/reports')
          result = response.data.filter(item => item.estado !== 'cerrado').map(item => ({
            id: item.id,
            kind: tab,
            title: `${item.especie} · ${item.tipo}`,
            detail: item.descripcion || `Reporte ${item.estado} · ${item.fecha}`,
            actions: ['Cerrar reporte']
          }))
        } else if (tab === 'Coincidencias') {
          const response = await api<{ data: { id: number; puntaje: number; perdida: ApiReport; encontrada: ApiReport }[] }>('/matches?status=SUGGESTED')
          result = response.data.map(item => ({
            id: item.id,
            kind: tab,
            title: `${item.perdida.especie} ↔ ${item.encontrada.especie} · ${Math.round(item.puntaje * 100)} %`,
            detail: `Reportes ${item.perdida.id} y ${item.encontrada.id}`,
            actions: ['Validar', 'Descartar']
          }))
        } else if (tab === 'Adopciones reportadas') {
          const response = await api<{ data: { id: number; details: string; createdAt: string; reporter: { name: string }; pet: { id: number; name: string | null; species: string; publisher: { name: string; email: string } | null } }[] }>('/adoptions/admin/reports')
          result = response.data.map(item => ({
            id: item.id,
            kind: tab,
            title: `${item.pet.name ?? item.pet.species} · publicación #${item.pet.id}`,
            detail: `${item.reporter.name} reportó: ${item.details}${item.pet.publisher ? ` · Publicada por ${item.pet.publisher.name} (${item.pet.publisher.email})` : ''} · ${new Date(item.createdAt).toLocaleString('es-PE')}`,
            actions: ['Bloquear publicación', 'Descartar denuncia']
          }))
        } else if (tab === 'Veterinarias') {
          const response = await api<{ data: { id: number; businessName: string; address: string; phone: string }[] }>('/moderation/veterinarians/pending')
          result = response.data.map(item => ({
            id: item.id,
            kind: tab,
            title: item.businessName,
            detail: `${item.address} · Tel. ${item.phone}`,
            actions: ['Verificar', 'Suspender']
          }))
        } else if (tab === 'Pagos') {
          const response = await api<{ data: { id: number; kind: string; amount: string; voucherUrl: string; plan: { monthlyLimit: number } | null; promotion: { durationDays: number; productName: string } | null }[] }>('/payments/pending')
          result = response.data.map(item => ({
            id: item.id,
            kind: tab,
            title: item.plan
              ? `Plan · ${item.plan.monthlyLimit} productos al mes`
              : `Promoción · ${item.promotion?.productName ?? 'Producto'} · ${item.promotion?.durationDays ?? 0} días`,
            detail: `S/ ${item.amount} · Comprobante: ${item.voucherUrl}`,
            actions: ['Confirmar pago', 'Rechazar']
          }))
        }
        if (active) setItems(result)
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'No se pudo cargar la información de moderación')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [tab, refresh])
  useEffect(() => { setReason(''); setError('') }, [tab])

  async function act(item: ModItem, action: string) {
    setActingId(item.id)
    setError('')
    try {
      if (item.kind === 'Reportes') {
        await api(`/reports/${item.id}/close`, {
          method: 'PATCH',
          body: JSON.stringify({ motivo: closeReason })
        })
      } else if (item.kind === 'Coincidencias') {
        await api(`/matches/${item.id}/review`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: action === 'Validar' ? 'VALIDATED' : 'DISCARDED',
            reason
          })
        })
      } else if (item.kind === 'Adopciones reportadas') {
        await api(`/adoptions/admin/reports/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            decision: action === 'Bloquear publicación' ? 'BLOCK' : 'DISMISS',
            reason
          })
        })
      } else if (item.kind === 'Veterinarias') {
        await api(`/moderation/veterinarians/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            decision: action === 'Verificar' ? 'VERIFY' : 'SUSPEND',
            reason
          })
        })
      } else {
        await api(`/payments/${item.id}/review`, {
          method: 'PATCH',
          body: JSON.stringify({
            decision: action === 'Confirmar pago' ? 'CONFIRM' : 'REJECT',
            reason
          })
        })
      }
      setReason('')
      setRefresh(current => current + 1)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo completar la acción')
    } finally {
      setActingId(null)
    }
  }
  const visibleItems = items.filter(item => item.kind === tab)
  return (
    <div className="page mod-page">
      {onBack && <button className="outline-button mod-back-button" onClick={onBack}><Icon name="chevron" size={14} /> Volver al panel de administración</button>}
      <p className="eyebrow">PANEL DE MODERACIÓN</p><h1>Pendientes por revisar</h1>
      <p className="req-sub">Cada acción queda registrada con usuario, fecha y motivo. La gestión de usuarios y planes queda reservada al administrador.</p>
      <button className="outline-button mod-refresh-button" disabled={loading || actingId !== null} onClick={() => setRefresh(current => current + 1)}>Actualizar cola</button>
      <div className="mod-tabs">{modTabs.map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab !== 'Registro' && tab !== 'Reportes' && <label className="form-field mod-reason"><span>Motivo de la acción (obligatorio)</span><div><input value={reason} onChange={e => setReason(e.target.value)} placeholder="Describe brevemente la decisión de moderación" /></div></label>}
      {tab === 'Reportes' && <label className="form-field mod-reason"><span>Motivo de cierre</span><div><select value={closeReason} onChange={event => setCloseReason(event.target.value)}><option value="reporte invalido">Reporte inválido</option><option value="duplicado">Duplicado</option><option value="reencuentro">Reencuentro</option><option value="mascota encontrada">Mascota encontrada</option></select></div></label>}
      {tab !== 'Registro' ? <div className="req-list">
        {loading && <p className="empty">Cargando…</p>}{error && <p className="form-error" role="alert">{error}</p>}
        {!loading && !error && visibleItems.length === 0 && <p className="empty">No hay elementos pendientes.</p>}
        {visibleItems.map(item => <article className="req-card" key={item.id}><div className="req-info"><b>{item.title}</b><small>{item.detail}</small></div><div className="req-actions">{item.actions.map((action, index) => <button key={action} className={index === 0 ? 'primary' : 'ghost'} disabled={actingId === item.id || (action !== 'Cerrar reporte' && reason.trim().length < 3)} onClick={() => act(item, action)}>{actingId === item.id ? 'Procesando…' : action}</button>)}</div></article>)}
      </div> : <div className="req-list">
        {loading && <p className="empty">Cargando registro…</p>}{error && <p className="form-error" role="alert">{error}</p>}
        {!loading && !error && log.length === 0 && <p className="empty">Aún no hay acciones registradas.</p>}
        {log.map(item => <article className="req-card" key={item.id}><div className="req-info"><b>{item.action}: {item.entity}</b><small>{item.moderator.name} · {new Date(item.createdAt).toLocaleString('es-PE')}</small><p>Motivo: {item.reason}</p></div></article>)}
      </div>}
    </div>
  )
}

function Dashboard({ back }: { back: () => void }) {
  type VetProduct = {
    id: number
    name: string
    description: string | null
    price: string
    category: string
    status: string
    avgRating: number | string
    ratingCount: number
    promocionado: boolean
    photos: { url: string }[]
  }
  type PlanOption = { monthlyLimit: number; price: number }
  const [catalog, setCatalog] = useState<VetProduct[]>([])
  const [quota, setQuota] = useState<{ used: number; limit: number; remaining: number } | null>(null)
  const [clinic, setClinic] = useState('')
  const [section, setSection] = useState<'catalog' | 'profile'>('catalog')
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [clinicAddress, setClinicAddress] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [planOptions, setPlanOptions] = useState<PlanOption[]>([])
  const [selectedPlan, setSelectedPlan] = useState<PlanOption | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<VetProduct | null>(null)
  const [dialog, setDialog] = useState<'new' | 'promotion' | 'plan' | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [price, setPrice] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [durationDays, setDurationDays] = useState(7)
  const [voucherUrl, setVoucherUrl] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  async function loadDashboard() {
    const [productsResult, quotaResult, vetResult, userResult] = await Promise.all([
      api<{ data: VetProduct[] }>('/products/mine'),
      api<{ data: { used: number; limit: number; remaining: number } }>('/products/quota'),
      api<{ data: { businessName: string; status: string; address: string; phone: string; location: { latitude: number; longitude: number } | null } }>('/veterinarians/mine'),
      api<{ data: { name: string } }>('/users/me')
    ])
    setCatalog(productsResult.data)
    setQuota(quotaResult.data)
    setClinic(vetResult.data.businessName)
    setClinicAddress(vetResult.data.address)
    setProfilePhone(vetResult.data.phone)
    setProfileName(userResult.data.name)
    setLatitude(vetResult.data.location ? String(vetResult.data.location.latitude) : '')
    setLongitude(vetResult.data.location ? String(vetResult.data.location.longitude) : '')
  }
  useEffect(() => {
    loadDashboard()
      .catch(reason => setError(reason instanceof Error ? reason.message : 'No se pudo cargar el panel'))
      .finally(() => setLoading(false))
  }, [])
  async function createProduct() {
    setSaving(true)
    setError('')
    try {
      await api('/products', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: description || undefined,
          category,
          price: Number(price),
          photoUrls: photoUrl ? [photoUrl] : []
        })
      })
      setDialog(null)
      setName('')
      setDescription('')
      setCategory('')
      setPrice('')
      setPhotoUrl('')
      await loadDashboard()
      flash(setMsg, 'Producto publicado.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo crear el producto')
    } finally {
      setSaving(false)
    }
  }
  async function saveClinicProfile() {
    setError('')
    if ((latitude.trim() && !longitude.trim()) || (!latitude.trim() && longitude.trim())) {
      setError('Selecciona la ubicación en el mapa o completa ambas coordenadas.')
      return
    }
    setSaving(true)
    try {
      await api('/veterinarians/mine', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profileName,
          businessName: clinic,
          address: clinicAddress,
          phone: profilePhone,
          ...(latitude.trim() && longitude.trim()
            ? { latitude: Number(latitude), longitude: Number(longitude) }
            : {})
        })
      })
      await loadDashboard()
      flash(setMsg, 'Perfil de la veterinaria actualizado.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo actualizar el perfil')
    } finally {
      setSaving(false)
    }
  }
  async function openPlans() {
    setError('')
    setDialog('plan')
    try {
      const result = await api<{ data: PlanOption[] }>('/plans')
      setPlanOptions(result.data)
      setSelectedPlan(result.data[0] ?? null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los planes')
    }
  }
  async function submitPayment() {
    setSaving(true)
    setError('')
    try {
      if (dialog === 'promotion' && selectedProduct) {
        await api('/payments/promotions', {
          method: 'POST',
          body: JSON.stringify({ productId: selectedProduct.id, durationDays, voucherUrl })
        })
        flash(setMsg, 'Solicitud de promoción enviada para revisión.')
      } else if (dialog === 'plan' && selectedPlan) {
        await api('/payments/plans', {
          method: 'POST',
          body: JSON.stringify({ monthlyLimit: selectedPlan.monthlyLimit, voucherUrl })
        })
        flash(setMsg, 'Solicitud de plan enviada para revisión.')
      }
      setDialog(null)
      setVoucherUrl('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo enviar el comprobante')
    } finally {
      setSaving(false)
    }
  }
  async function deactivateProduct(productId: number) {
    try {
      await api(`/products/${productId}`, { method: 'DELETE' })
      await loadDashboard()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo desactivar el producto')
    }
  }
  return (
    <div className="dashboard-page">{msg && <div className="toast">{msg}</div>}
      <aside className="dash-sidebar"><Logo onClick={back} /><div className="clinic-profile"><span>{clinic.slice(0, 2).toUpperCase() || 'VT'}</span><div><b>{clinic || 'Mi veterinaria'}</b><small>Panel veterinario</small></div></div><nav><button className={section === 'catalog' ? 'active' : ''} onClick={() => setSection('catalog')}><Icon name="package" />Mis productos{quota && <span>{quota.used}</span>}</button><button className={section === 'profile' ? 'active' : ''} onClick={() => setSection('profile')}><Icon name="vet" />Mi clínica</button><button onClick={openPlans}><Icon name="sparkles" />Planes</button><button onClick={back}><Icon name="heart" />Comunidad</button></nav><button className="back-community" onClick={back}><Icon name="chevron" size={14} /> Volver a la comunidad</button></aside>
      <main className="dash-main"><header className="dash-top"><div><p>Panel veterinario</p><h1>{section === 'catalog' ? 'Mis productos' : 'Perfil de mi clínica'}</h1></div><span className="dash-avatar">{clinic.slice(0, 2).toUpperCase() || 'VT'}</span></header><div className="dash-content">
        {error && <p className="form-error" role="alert">{error}</p>}
        {section === 'catalog' ? <>
          <div className="quota-banner"><span className="quota-icon"><Icon name="package" /></span><div className="quota-info"><div><p>{quota?.limit && quota.limit > 10 ? 'Plan activo' : 'Plan gratuito mensual'}</p><b>{quota ? `${quota.used} / ${quota.limit} productos usados este mes` : 'Consultando cuota…'}</b></div><div className="progress"><i style={{ width: `${quota ? Math.min(100, quota.used / quota.limit * 100) : 0}%` }} /></div><small>Reinicio por mes calendario · America/Lima</small></div><button className="upgrade" onClick={openPlans}><Icon name="sparkles" /> Ampliar límite</button></div>
          <div className="dash-toolbar"><div><h2>Catálogo de productos</h2><p>Administra disponibilidad, precios y promociones.</p></div><div><button className="primary" disabled={!quota?.remaining} onClick={() => setDialog('new')}><Icon name="plus" /> Nuevo producto</button></div></div>
          {loading && <p className="empty">Cargando catálogo…</p>}
          {!loading && !error && catalog.length === 0 && <p className="empty">Todavía no tienes productos publicados.</p>}
          <div className="product-table"><div className="table-head"><span>PRODUCTO</span><span>ESTADO</span><span>PRECIO</span><span>CALIFICACIÓN</span><span>PROMOCIÓN</span><span /></div>{catalog.map(product => <div className="table-row" key={product.id}><div className="table-product"><img src={product.photos[0]?.url ?? products[0].image} alt="" /><div><b>{product.name}</b><small>{product.category}</small></div></div><span className={`table-status ${product.status !== 'ACTIVE' ? 'paused' : ''}`}>{product.status === 'ACTIVE' ? 'Activo' : 'Inactivo'}</span><b>S/ {Number(product.price).toFixed(2)}</b><div className="rating"><Icon name="star" filled size={13} /><b>{Number(product.avgRating) ? Number(product.avgRating).toFixed(1) : '—'}</b><span>({product.ratingCount})</span></div><div>{product.promocionado ? <span className="promo active">Activa</span> : <span className="no-promo">—</span>}</div><div className="req-actions"><button className="more" onClick={() => { setSelectedProduct(product); setDialog('promotion') }}>Promocionar</button>{product.status === 'ACTIVE' && <button className="more" onClick={() => deactivateProduct(product.id)}>Pausar</button>}</div></div>)}</div>
        </> : <section className="account-card vet-profile-card">
          <p className="eyebrow">PERFIL COMERCIAL</p><h2>Información de la clínica</h2><p className="req-sub">Los cambios de ubicación se publican como dirección comercial exacta.</p>
          <div className="form-grid">
            <FormField label="Nombre de la cuenta" placeholder="Nombre del responsable" value={profileName} onChange={setProfileName} />
            <FormField label="Nombre de la veterinaria" placeholder="Nombre comercial" value={clinic} onChange={setClinic} />
            <FormField label="Teléfono de contacto" placeholder="Número de contacto" value={profilePhone} onChange={setProfilePhone} />
            <FormField label="Dirección" placeholder="Dirección comercial" value={clinicAddress} onChange={setClinicAddress} />
          </div>
          <label className="form-field"><span>Selecciona la ubicación exacta en el mapa</span></label>
          <div className="report-location-picker vet-location-map"><MapContainer center={[Number(latitude) || CUSCO_CENTER[0], Number(longitude) || CUSCO_CENTER[1]]} zoom={13} scrollWheelZoom={false}><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><LocationClickHandler onSelect={point => { setLatitude(String(point.latitude)); setLongitude(String(point.longitude)) }} />{latitude && longitude && <CircleMarker center={[Number(latitude), Number(longitude)]} radius={9} pathOptions={{ color: '#0d9488' }} />}</MapContainer></div>
          <div className="profile-coordinates"><span>Latitud: {latitude || 'sin seleccionar'}</span><span>Longitud: {longitude || 'sin seleccionar'}</span></div>
          <button className="primary" disabled={saving || !profileName.trim() || !clinic.trim() || !clinicAddress.trim() || !profilePhone.trim()} onClick={saveClinicProfile}>{saving ? 'Guardando…' : 'Guardar perfil'}</button>
        </section>}
      </div></main>
      {dialog && <div className="modal-backdrop" onMouseDown={() => { setDialog(null); setError('') }}><div className="contact-modal" onMouseDown={event => event.stopPropagation()}>
        <button className="modal-close" onClick={() => setDialog(null)}><Icon name="x" /></button>
        {dialog === 'new' ? <>
          <p className="eyebrow">NUEVO PRODUCTO</p><h2>Publicar en el catálogo</h2>
          <FormField label="Nombre" placeholder="Nombre del producto" value={name} onChange={setName} />
          <FormField label="Descripción (opcional)" placeholder="Detalles del producto" value={description} onChange={setDescription} />
          <FormField label="Categoría" placeholder="Alimentos, accesorios…" value={category} onChange={setCategory} />
          <FormField label="Precio (S/)" placeholder="0.00" value={price} onChange={setPrice} />
          <FormField label="URL de foto (opcional)" placeholder="https://…" value={photoUrl} onChange={setPhotoUrl} inputType="text" />
          <button className="primary modal-action" disabled={saving || !name || !category || !price || !quota?.remaining} onClick={createProduct}>{saving ? 'Publicando…' : 'Publicar producto'}</button>
        </> : dialog === 'promotion' ? <>
          <p className="eyebrow">PROMOCIONAR PRODUCTO</p><h2>{selectedProduct?.name}</h2>
          <label className="form-field"><span>Duración</span><div><select value={durationDays} onChange={event => setDurationDays(Number(event.target.value))}><option value={7}>7 días</option><option value={15}>15 días</option><option value={30}>30 días</option></select></div></label>
          <FormField label="URL del comprobante" placeholder="https://…" value={voucherUrl} onChange={setVoucherUrl} />
          <small className="privacy-note">La promoción queda pendiente hasta que un moderador confirme el pago.</small>
          <button className="primary modal-action" disabled={saving || !voucherUrl || !selectedProduct} onClick={submitPayment}>{saving ? 'Enviando…' : 'Enviar solicitud'}</button>
        </> : <>
          <p className="eyebrow">AMPLIAR CUOTA</p><h2>Planes disponibles</h2>
          {planOptions.length === 0 ? <p className="mod-note">Los planes aún no tienen precios configurados. Podrás continuar cuando se habiliten.</p> : <>
            <label className="form-field"><span>Plan</span><div><select value={selectedPlan?.monthlyLimit ?? ''} onChange={event => setSelectedPlan(planOptions.find(option => option.monthlyLimit === Number(event.target.value)) ?? null)}>{planOptions.map(option => <option key={option.monthlyLimit} value={option.monthlyLimit}>{option.monthlyLimit} productos · S/ {option.price.toFixed(2)}</option>)}</select></div></label>
            <FormField label="URL del comprobante" placeholder="https://…" value={voucherUrl} onChange={setVoucherUrl} />
            <button className="primary modal-action" disabled={saving || !voucherUrl || !selectedPlan} onClick={submitPayment}>{saving ? 'Enviando…' : 'Solicitar plan'}</button>
          </>}
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div></div>}
    </div>
  )
}

function AdminDashboard({ back, openModeration }: { back: () => void; openModeration: () => void }) {
  type AdminUser = {
    id: number
    name: string
    email: string
    phone: string | null
    role: string
    status: string
    vet: { businessName: string; status: string } | null
  }
  type AdminPayment = {
    id: number
    kind: string
    amount: string
    voucherUrl: string | null
    createdAt: string
    plan: { monthlyLimit: number; veterinarian: string } | null
    promotion: { durationDays: number; productName: string; veterinarian: string } | null
  }
  type AdminPlan = {
    id: number
    monthlyLimit: number
    price: string
    active: boolean
    startsAt: string | null
    endsAt: string | null
    veterinarian: string
    veterinarianStatus: string
    email: string
    userStatus: string
  }
  type AdminAdoptionReport = {
    id: number
    details: string
    createdAt: string
    reporter: { name: string }
    pet: {
      id: number
      name: string | null
      species: string
      description: string | null
      adoptionStatus: AdminAdoption['adoptionStatus']
      publisher: { name: string; email: string } | null
    }
  }
  const [section, setSection] = useState<'users' | 'payments' | 'plans' | 'publications' | 'cityReports' | 'reports'>('users')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [publications, setPublications] = useState<AdminAdoption[]>([])
  const [cityReports, setCityReports] = useState<ApiReport[]>([])
  const [listingReports, setListingReports] = useState<AdminAdoptionReport[]>([])
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [userPage, setUserPage] = useState(1)
  const [userTotal, setUserTotal] = useState(0)
  const [userSearch, setUserSearch] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL')
  const [userRoleFilter, setUserRoleFilter] = useState('ALL')
  const [reason, setReason] = useState('')
  const [listingReportReason, setListingReportReason] = useState('')
  const [cityReportCloseReason, setCityReportCloseReason] = useState('reporte invalido')
  const [cityReportDeactivationReason, setCityReportDeactivationReason] = useState('')
  const [publicationSearch, setPublicationSearch] = useState('')
  const [publicationStatus, setPublicationStatus] = useState<'ALL' | 'AVAILABLE' | 'REVIEW_PENDING' | 'ADOPTED' | 'WITHDRAWN' | 'BLOCKED'>('ALL')
  const [listingReactivationReason, setListingReactivationReason] = useState('')
  const [selectedPublication, setSelectedPublication] = useState<AdminAdoption | null>(null)
  const [withdrawalReason, setWithdrawalReason] = useState('')
  const [withdrawalError, setWithdrawalError] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refreshingPublications, setRefreshingPublications] = useState(false)

  async function loadAdminData() {
    const [currentUserResult, usersResult, paymentsResult, plansResult, publicationsResult, listingReportsResult, cityReportsResult] = await Promise.all([
      api<{ data: { id: number } }>('/users/me'),
      api<{ data: { items: AdminUser[]; total: number } }>(`/users?page=${userPage}&limit=25`),
      api<{ data: AdminPayment[] }>('/payments/pending'),
      api<{ data: AdminPlan[] }>('/plans/admin'),
      api<{ data: AdminAdoption[] }>('/adoptions/admin/listings'),
      api<{ data: AdminAdoptionReport[] }>('/adoptions/admin/reports'),
      api<{ data: ApiReport[] }>('/reports/admin')
    ])
    setCurrentUserId(currentUserResult.data.id)
    setUsers(usersResult.data.items)
    setUserTotal(usersResult.data.total)
    setPayments(paymentsResult.data)
    setPlans(plansResult.data)
    setPublications(publicationsResult.data)
    setListingReports(listingReportsResult.data)
    setCityReports(cityReportsResult.data)
  }

  async function refreshAdminData() {
    setLoading(true)
    setError('')
    try {
      await loadAdminData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar la administración')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refreshAdminData()
  }, [userPage])

  async function changeUserStatus(user: AdminUser) {
    if (user.id === currentUserId && user.status === 'ACTIVE') {
      setError('No puedes suspender tu propia cuenta.')
      return
    }
    if (reason.trim().length < 3) {
      setError('Escribe un motivo de al menos 3 caracteres para registrar el cambio.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: AdminUser }>(`/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
          reason: reason.trim()
        })
      })
      setUsers(current => current.map(item => item.id === user.id ? result.data : item))
      setReason('')
      flash(setNotice, user.status === 'ACTIVE' ? 'Cuenta suspendida correctamente.' : 'Cuenta reactivada correctamente.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la cuenta')
    } finally {
      setSaving(false)
    }
  }

  async function reviewPayment(paymentId: number, decision: 'CONFIRM' | 'REJECT') {
    if (decision === 'REJECT' && reason.trim().length < 3) {
      setError('Indica el motivo del rechazo.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api(`/payments/${paymentId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          ...(reason.trim() ? { reason: reason.trim() } : {})
        })
      })
      await loadAdminData()
      setReason('')
      flash(setNotice, decision === 'CONFIRM' ? 'Pago confirmado.' : 'Pago rechazado.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo revisar el pago')
    } finally {
      setSaving(false)
    }
  }

  async function cancelPlan(plan: AdminPlan) {
    if (!plan.active) return
    if (reason.trim().length < 3) {
      setError('Escribe el motivo para cancelar el plan.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await api(`/plans/${plan.id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reason.trim() })
      })
      await loadAdminData()
      setReason('')
      flash(setNotice, 'Plan cancelado correctamente.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cancelar el plan')
    } finally {
      setSaving(false)
    }
  }

  async function withdrawPublication() {
    if (!selectedPublication) return
    const reasonText = withdrawalReason.trim()
    if (reasonText.length < 3) {
      setWithdrawalError('Escribe un motivo de al menos 3 caracteres.')
      return
    }

    setSaving(true)
    setWithdrawalError('')
    setError('')
    try {
      const result = await api<{ data: AdminAdoption }>(
        `/adoptions/admin/listings/${selectedPublication.id}/withdraw`,
        { method: 'PATCH', body: JSON.stringify({ reason: reasonText }) }
      )
      setPublications(current => current.map(publication =>
        publication.id === result.data.id ? result.data : publication
      ))
      setSelectedPublication(null)
      setWithdrawalReason('')
      flash(setNotice, 'Publicación retirada. El motivo quedó registrado en la auditoría.')
    } catch (cause) {
      setWithdrawalError(cause instanceof Error ? cause.message : 'No se pudo retirar la publicación')
    } finally {
      setSaving(false)
    }
  }

  async function reactivateBlockedListing(publication: AdminAdoption) {
    const reasonText = listingReactivationReason.trim()
    if (reasonText.length < 3) {
      setError('Escribe un motivo de al menos 3 caracteres para reactivar la publicación.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: AdminAdoption }>(
        `/adoptions/admin/listings/${publication.id}/reactivate`,
        { method: 'PATCH', body: JSON.stringify({ reason: reasonText }) }
      )
      setPublications(current => current.map(item => item.id === publication.id ? result.data : item))
      setListingReactivationReason('')
      flash(setNotice, 'Publicación reactivada; el plazo de eliminación quedó cancelado.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reactivar la publicación')
    } finally {
      setSaving(false)
    }
  }

  async function refreshPublications() {
    setRefreshingPublications(true)
    setError('')
    try {
      const result = await api<{ data: AdminAdoption[] }>('/adoptions/admin/listings')
      setPublications(result.data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron actualizar las publicaciones')
    } finally {
      setRefreshingPublications(false)
    }
  }

  async function reviewAdoptionReport(report: AdminAdoptionReport, decision: 'BLOCK' | 'DISMISS') {
    const reasonText = listingReportReason.trim()
    if (reasonText.length < 3) {
      setError('Escribe un motivo de al menos 3 caracteres para resolver la denuncia.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: { adoptionStatus: AdminAdoption['adoptionStatus']; moderationBlockedAt: string | null } }>(
        `/adoptions/admin/reports/${report.id}`,
        { method: 'PATCH', body: JSON.stringify({ decision, reason: reasonText }) }
      )
      setListingReports(current => current.filter(item =>
        decision === 'BLOCK' ? item.pet.id !== report.pet.id : item.id !== report.id
      ))
      setPublications(current => current.map(publication =>
        publication.id === report.pet.id
          ? {
            ...publication,
            adoptionStatus: result.data.adoptionStatus,
            moderationBlockedAt: result.data.moderationBlockedAt
          }
          : publication
      ))
      setListingReportReason('')
      flash(setNotice, decision === 'BLOCK'
        ? 'Publicación bloqueada; dejó de mostrarse al público y la acción quedó auditada.'
        : 'Denuncia descartada; se actualizó el estado de la publicación.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo resolver la denuncia')
    } finally {
      setSaving(false)
    }
  }

  async function closeCityReport(report: ApiReport) {
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: ApiReport }>(`/reports/${report.id}/close`, {
        method: 'PATCH',
        body: JSON.stringify({ motivo: cityReportCloseReason })
      })
      setCityReports(current => current.map(item => item.id === report.id ? result.data : item))
      flash(setNotice, `Reporte de ${report.especie} cerrado correctamente.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cerrar el reporte')
    } finally {
      setSaving(false)
    }
  }

  async function deactivateCityReport(report: ApiReport) {
    const reasonText = cityReportDeactivationReason.trim()
    if (reasonText.length < 3) {
      setError('Escribe un motivo de al menos 3 caracteres para desactivar el reporte.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: ApiReport }>(`/reports/admin/${report.id}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reasonText })
      })
      setCityReports(current => current.map(item => item.id === report.id ? result.data : item))
      setCityReportDeactivationReason('')
      flash(setNotice, 'Reporte desactivado; ya no aparece al público y la acción quedó auditada.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo desactivar el reporte')
    } finally {
      setSaving(false)
    }
  }

  async function reactivateCityReport(report: ApiReport) {
    const reasonText = cityReportDeactivationReason.trim()
    if (reasonText.length < 3) {
      setError('Escribe un motivo de al menos 3 caracteres para reactivar el reporte.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await api<{ data: ApiReport }>(`/reports/admin/${report.id}/reactivate`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reasonText })
      })
      setCityReports(current => current.map(item => item.id === report.id ? result.data : item))
      setCityReportDeactivationReason('')
      flash(setNotice, 'Reporte reactivado; la eliminación automática quedó cancelada.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reactivar el reporte')
    } finally {
      setSaving(false)
    }
  }

  const normalizedPublicationSearch = publicationSearch.trim().toLowerCase()
  const normalizedUserSearch = userSearch.trim().toLowerCase()
  const filteredUsers = users.filter(user => {
    if (userStatusFilter !== 'ALL' && user.status !== userStatusFilter) return false
    if (userRoleFilter !== 'ALL' && user.role !== userRoleFilter) return false
    if (!normalizedUserSearch) return true
    const searchable = [
      user.name,
      user.email,
      user.phone,
      user.role,
      user.vet?.businessName
    ].filter(Boolean).join(' ').toLowerCase()
    return searchable.includes(normalizedUserSearch)
  })
  const filteredPublications = publications.filter(publication => {
    if (publicationStatus !== 'ALL' && publication.adoptionStatus !== publicationStatus) return false
    if (!normalizedPublicationSearch) return true
    const searchable = [
      publication.name,
      publication.species,
      publication.breed,
      publication.publisher?.name,
      publication.publisher?.email,
      String(publication.id)
    ].filter(Boolean).join(' ').toLowerCase()
    return searchable.includes(normalizedPublicationSearch)
  })
  const blockedPublications = publications.filter(publication => publication.adoptionStatus === 'BLOCKED')

  const tabs: { id: typeof section; label: string; icon: IconName }[] = [
    { id: 'users', label: 'Usuarios', icon: 'user' },
    { id: 'payments', label: 'Pagos pendientes', icon: 'package' },
    { id: 'plans', label: 'Planes contratados', icon: 'sparkles' },
    { id: 'publications', label: 'Publicaciones', icon: 'paw' },
    { id: 'cityReports', label: 'Reportes en Cusco', icon: 'map' },
    { id: 'reports', label: 'Denuncias', icon: 'shield' }
  ]

  return (
    <div className="dashboard-page admin-dashboard">
      <aside className="dash-sidebar"><Logo onClick={back} /><div className="clinic-profile"><span>AD</span><div><b>Administración</b><small>Acceso ADMIN</small></div></div><nav>{tabs.map(tab => <button key={tab.id} className={section === tab.id ? 'active' : ''} onClick={() => setSection(tab.id)}><Icon name={tab.icon} />{tab.label}{tab.id === 'payments' && payments.length > 0 && <span>{payments.length}</span>}{tab.id === 'cityReports' && cityReports.filter(report => report.activa && report.estado !== 'cerrado').length > 0 && <span>{cityReports.filter(report => report.activa && report.estado !== 'cerrado').length}</span>}{tab.id === 'reports' && listingReports.length > 0 && <span>{listingReports.length}</span>}</button>)}<button onClick={openModeration}><Icon name="shield" />Cola de moderación</button></nav><button className="back-community" onClick={back}><Icon name="chevron" size={14} /> Volver a la comunidad</button></aside>
      <main className="dash-main"><header className="dash-top"><div><p>Panel de control</p><h1>Administración del sistema</h1></div><span className="dash-avatar">AD</span></header><div className="dash-content">
        <section className="admin-welcome"><div><p className="eyebrow">ADMINISTRADOR</p><h2>Control de cuentas, publicaciones y planes</h2><p>Las acciones sensibles quedan registradas con su motivo.</p></div><Icon name="shield" size={30} /></section>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="admin-notice" role="status">{notice}</p>}
        <div className="account-stats"><button onClick={() => setSection('users')}><span>Usuarios</span><b>{userTotal}</b><small>Usuarios registrados</small></button><button onClick={() => setSection('payments')}><span>Pagos por revisar</span><b>{payments.length}</b><small>Solicitudes pendientes</small></button><button onClick={() => setSection('plans')}><span>Planes vigentes</span><b>{plans.filter(plan => plan.active).length}</b><small>Contratos activos</small></button><button onClick={() => setSection('publications')}><span>Publicaciones</span><b>{publications.length}</b><small>{publications.filter(publication => publication.adoptionStatus === 'REVIEW_PENDING').length} pendientes de denuncia</small></button><button onClick={() => setSection('cityReports')}><span>Reportes en Cusco</span><b>{cityReports.filter(report => report.activa && report.estado !== 'cerrado').length}</b><small>Perdidas o encontradas activas</small></button><button onClick={() => setSection('reports')}><span>Denuncias pendientes</span><b>{listingReports.length}</b><small>Publicaciones ocultas por reportes</small></button></div>
        <div className="admin-tabs">{tabs.map(tab => <button key={tab.id} className={section === tab.id ? 'active' : ''} onClick={() => setSection(tab.id)}><Icon name={tab.icon} size={15} />{tab.label}</button>)}</div>
        {section === 'users' && <section>
          <div className="dash-toolbar"><div><h2>Gestión de usuarios</h2><p>Suspende o reactiva cuentas; cada cambio requiere motivo y deja auditoría.</p></div><button type="button" className="outline-button" disabled={loading || saving} onClick={() => void refreshAdminData()}>Actualizar</button></div>
          <div className="admin-user-filters">
            <label className="admin-search"><Icon name="search" size={16} /><input type="search" value={userSearch} onChange={event => setUserSearch(event.target.value)} placeholder="Buscar nombre, correo o veterinaria" aria-label="Buscar usuarios" /></label>
            <label className="admin-status-filter"><span>Estado</span><select value={userStatusFilter} onChange={event => setUserStatusFilter(event.target.value as typeof userStatusFilter)} aria-label="Filtrar usuarios por estado"><option value="ALL">Todos</option><option value="ACTIVE">Activos</option><option value="SUSPENDED">Suspendidos</option></select></label>
            <label className="admin-status-filter"><span>Rol</span><select value={userRoleFilter} onChange={event => setUserRoleFilter(event.target.value)} aria-label="Filtrar usuarios por rol"><option value="ALL">Todos</option><option value="CITIZEN">Ciudadano</option><option value="VET">Veterinaria</option><option value="MODERATOR">Moderador</option><option value="ADMIN">Administrador</option></select></label>
          </div>
          <FormField label="Motivo administrativo" placeholder="Indica el motivo del cambio" value={reason} onChange={setReason} />
          <p className="admin-form-hint">El motivo debe tener al menos 3 caracteres. La cuenta con la que iniciaste sesión no se puede suspender.</p>
          <div className="admin-list">{filteredUsers.map(user => <article className="admin-row" key={user.id}><div className="admin-user"><span className="req-avatar"><Icon name={user.role === 'VET' ? 'vet' : 'user'} /></span><div><b>{user.name}</b><small>{user.email} · {user.role}</small>{user.vet && <small>{user.vet.businessName} · veterinaria {user.vet.status}</small>}{user.id === currentUserId && <small>Sesión actual: no se puede suspender</small>}</div></div><span className={`table-status ${user.status === 'ACTIVE' ? '' : 'paused'}`}>{user.status === 'ACTIVE' ? 'Activo' : 'Suspendido'}</span><button className={user.status === 'ACTIVE' ? 'danger-outline' : 'outline-button'} disabled={saving || (user.id === currentUserId && user.status === 'ACTIVE')} onClick={() => changeUserStatus(user)}>{user.status === 'ACTIVE' ? 'Suspender' : 'Reactivar'}</button></article>)}</div>
          {loading && <p className="empty">Cargando usuarios…</p>}
          {!loading && !error && filteredUsers.length === 0 && <p className="empty">{users.length ? 'No hay usuarios que coincidan con esos filtros.' : 'No hay usuarios registrados.'}</p>}
          {!loading && userTotal > 0 && <div className="admin-pagination"><span>Mostrando {(userPage - 1) * 25 + 1}–{Math.min(userPage * 25, userTotal)} de {userTotal}</span><div><button className="outline-button" disabled={userPage <= 1} onClick={() => setUserPage(page => page - 1)}>Anterior</button><span>Página {userPage} de {Math.ceil(userTotal / 25)}</span><button className="outline-button" disabled={userPage >= Math.ceil(userTotal / 25)} onClick={() => setUserPage(page => page + 1)}>Siguiente</button></div></div>}
        </section>}
        {section === 'payments' && <section><div className="dash-toolbar"><div><h2>Pagos pendientes</h2><p>Confirma o rechaza comprobantes de planes y promociones.</p></div><button type="button" className="outline-button" disabled={loading || saving} onClick={() => void refreshAdminData()}>Actualizar</button></div><FormField label="Motivo (obligatorio al rechazar)" placeholder="Motivo de rechazo o nota de revisión" value={reason} onChange={setReason} /><div className="admin-list">{payments.map(payment => {
          const item = payment.plan
            ? `Plan de ${payment.plan.veterinarian} · ${payment.plan.monthlyLimit} productos al mes`
            : `${payment.promotion?.productName ?? 'Promoción'} · ${payment.promotion?.veterinarian ?? 'Veterinaria'} · ${payment.promotion?.durationDays ?? 0} días`
          return <article className="admin-row" key={payment.id}><div className="admin-user"><span className="req-avatar"><Icon name={payment.kind === 'PLAN' ? 'sparkles' : 'star'} /></span><div><b>{item}</b><small>S/ {Number(payment.amount).toFixed(2)} · {new Date(payment.createdAt).toLocaleString('es-PE')}</small>{payment.voucherUrl && <a className="admin-link" href={payment.voucherUrl} target="_blank" rel="noreferrer">Ver comprobante</a>}</div></div><div className="req-actions"><button className="primary" disabled={saving} onClick={() => reviewPayment(payment.id, 'CONFIRM')}>Confirmar</button><button className="danger-outline" disabled={saving || reason.trim().length < 3} onClick={() => reviewPayment(payment.id, 'REJECT')}>Rechazar</button></div></article>
        })}</div>{loading && <p className="empty">Cargando pagos…</p>}{!loading && !error && payments.length === 0 && <p className="empty">No hay pagos pendientes.</p>}</section>}
        {section === 'plans' && <section><div className="dash-toolbar"><div><h2>Planes contratados</h2><p>Administra vigencias; el catálogo de precios se configura en el servidor.</p></div><button type="button" className="outline-button" disabled={loading || saving} onClick={() => void refreshAdminData()}>Actualizar</button></div><p className="mod-note">Los paquetes y precios se definen en <code>PLAN_OPTIONS_JSON</code>. Desde aquí puedes revisar contratos activos y cancelarlos con un motivo.</p><FormField label="Motivo de cancelación" placeholder="Motivo obligatorio para cancelar" value={reason} onChange={setReason} /><div className="admin-list">{plans.map(plan => <article className="admin-row" key={plan.id}><div className="admin-user"><span className="req-avatar"><Icon name="sparkles" /></span><div><b>{plan.veterinarian}</b><small>{plan.email} · {plan.monthlyLimit} productos · S/ {Number(plan.price).toFixed(2)}</small><small>{plan.startsAt ? new Date(plan.startsAt).toLocaleDateString('es-PE') : 'Pendiente'} — {plan.endsAt ? new Date(plan.endsAt).toLocaleDateString('es-PE') : 'Sin vencimiento'}</small></div></div><span className={`table-status ${plan.active ? '' : 'paused'}`}>{plan.active ? 'Activo' : 'Inactivo'}</span>{plan.active && <button className="danger-outline" disabled={saving || reason.trim().length < 3} onClick={() => cancelPlan(plan)}>Cancelar plan</button>}</article>)}</div>{loading && <p className="empty">Cargando planes…</p>}{!loading && !error && plans.length === 0 && <p className="empty">Todavía no existen contratos de planes.</p>}</section>}
        {section === 'publications' && <section>
          <div className="dash-toolbar"><div><h2>Publicaciones de adopción</h2><p>{publications.length} publicaciones · Revisa estados y retira las disponibles con motivo auditado.</p></div><button type="button" className="outline-button" disabled={refreshingPublications || saving} onClick={() => void refreshPublications()}>{refreshingPublications ? 'Actualizando…' : 'Actualizar'}</button></div>
          <div className="admin-publication-filters">
            <label className="admin-search"><Icon name="search" size={16} /><input type="search" value={publicationSearch} onChange={event => setPublicationSearch(event.target.value)} placeholder="Buscar mascota, autor o correo" aria-label="Buscar publicaciones de adopción" /></label>
            <label className="admin-status-filter"><span>Estado</span><select value={publicationStatus} onChange={event => setPublicationStatus(event.target.value as typeof publicationStatus)} aria-label="Filtrar publicaciones por estado"><option value="ALL">Todos</option><option value="AVAILABLE">Disponible</option><option value="REVIEW_PENDING">En revisión</option><option value="BLOCKED">Bloqueada</option><option value="WITHDRAWN">Retirada</option><option value="ADOPTED">Adoptada</option></select></label>
          </div>
          {blockedPublications.some(publication => isWithinModerationWindow(publication.moderationBlockedAt)) && <FormField label="Motivo obligatorio de reactivación (mínimo 3 caracteres)" placeholder="Indica por qué se habilita nuevamente la publicación" value={listingReactivationReason} onChange={setListingReactivationReason} />}
          <div className="admin-list">{filteredPublications.map(publication => {
            const statusLabel = publication.adoptionStatus === 'AVAILABLE' ? 'Disponible'
              : publication.adoptionStatus === 'REVIEW_PENDING' ? 'En revisión'
                : publication.adoptionStatus === 'BLOCKED' ? 'Bloqueada'
              : publication.adoptionStatus === 'WITHDRAWN' ? 'Retirada'
                : publication.adoptionStatus === 'ADOPTED' ? 'Adoptada' : publication.adoptionStatus
            return <article className="admin-row" key={publication.id}>
              <div className="admin-user"><span className="req-avatar"><Icon name="paw" /></span><div><b>{publication.name || `Mascota #${publication.id}`} · {publication.species}</b><small>{publication.breed || 'Raza no especificada'}{publication.size ? ` · ${publication.size}` : ''}</small><small>Publicado por {publication.publisher?.name ?? 'Usuario desconocido'} · {publication.publisher?.email ?? 'Sin correo'}</small>{publication.adoptionStatus === 'REVIEW_PENDING' && <small className="adoption-review-note">Oculta al público mientras se revisa una denuncia.</small>}{publication.adoptionStatus === 'BLOCKED' && publication.moderationBlockedAt && <small className="adoption-review-note">{isWithinModerationWindow(publication.moderationBlockedAt) ? 'Se eliminará automáticamente el ' : 'Plazo de reactivación vencido; eliminación programada para '}{moderationDeletionDate(publication.moderationBlockedAt)}.</small>}<small>{new Date(publication.createdAt).toLocaleDateString('es-PE')}</small></div></div>
              <span className={`table-status ${publication.adoptionStatus === 'AVAILABLE' ? '' : 'paused'}`}>{statusLabel}</span>
              {publication.adoptionStatus === 'AVAILABLE' && <button className="danger-outline" disabled={saving} onClick={() => { setSelectedPublication(publication); setWithdrawalError('') }}>Retirar</button>}
              {publication.adoptionStatus === 'BLOCKED' && isWithinModerationWindow(publication.moderationBlockedAt) && <button className="outline-button" disabled={saving || listingReactivationReason.trim().length < 3} onClick={() => void reactivateBlockedListing(publication)}>Reactivar</button>}
            </article>
          })}</div>
          {loading && <p className="empty">Cargando publicaciones…</p>}
          {!loading && !error && filteredPublications.length === 0 && <p className="empty">{publications.length ? 'No hay publicaciones que coincidan con esos filtros.' : 'No hay publicaciones de adopción en la base de datos. Un usuario debe publicar una mascota desde Adopciones con su teléfono registrado; después pulsa Actualizar.'}</p>}
        </section>}
        {section === 'cityReports' && <section>
          <div className="dash-toolbar"><div><h2>REPORTES EN CUSCO</h2><p>Ayudemos a que vuelvan a casa. Revisa los reportes y desactiva duplicados o publicaciones inválidas.</p></div><button type="button" className="outline-button" disabled={loading || saving} onClick={() => void refreshAdminData()}>Actualizar</button></div>
          <label className="form-field"><span>Motivo para cerrar un reporte</span><div><select value={cityReportCloseReason} onChange={event => setCityReportCloseReason(event.target.value)}><option value="reporte invalido">Reporte inválido</option><option value="duplicado">Duplicado</option><option value="reencuentro">Reencuentro</option><option value="mascota encontrada">Mascota encontrada</option></select></div></label>
          <FormField label="Motivo obligatorio para desactivar o reactivar (mínimo 3 caracteres)" placeholder="Ej. Duplicado confirmado o reporte verificado" value={cityReportDeactivationReason} onChange={setCityReportDeactivationReason} />
          <p className="admin-form-hint">Desactivar oculta el reporte de la lista y el mapa. Si no se reactiva dentro de 48 horas, se eliminará junto con sus coincidencias.</p>
          <div className="admin-list">{cityReports.map(report => (
            <article className="admin-row" key={report.id}>
              <div className="admin-user"><span className="req-avatar"><Icon name="map" /></span><div><b>{report.tipo === 'perdida' ? 'Perdida' : 'Encontrada'}: {report.especie}</b><small>{new Date(`${report.fecha}T12:00:00`).toLocaleDateString('es-PE')} · {reportStatusLabel(report)}</small>{report.creador && <small>Publicado por {report.creador.name} · {report.creador.email}</small>}{!report.activa && report.desactivado_en && <small className="adoption-review-note">{isWithinModerationWindow(report.desactivado_en) ? 'Se eliminará automáticamente el ' : 'Plazo de reactivación vencido; eliminación programada para '}{moderationDeletionDate(report.desactivado_en)}.</small>}<small>{report.raza ?? 'Raza no especificada'}{report.tamano ? ` · ${report.tamano}` : ''}{report.color ? ` · ${report.color}` : ''}</small>{report.descripcion && <small>{report.descripcion}</small>}</div></div>
              <div className="admin-report-actions">{report.activa && report.estado !== 'cerrado' && <button type="button" className="outline-button" disabled={saving} onClick={() => void closeCityReport(report)}>Cerrar reporte</button>}{report.activa && <button type="button" className="danger-outline" disabled={saving || cityReportDeactivationReason.trim().length < 3} onClick={() => void deactivateCityReport(report)}>Desactivar</button>}{!report.activa && isWithinModerationWindow(report.desactivado_en) && <button type="button" className="outline-button" disabled={saving || cityReportDeactivationReason.trim().length < 3} onClick={() => void reactivateCityReport(report)}>Reactivar</button>}</div>
            </article>
          ))}</div>
          {loading && <p className="empty">Cargando reportes…</p>}
          {!loading && !error && cityReports.length === 0 && <p className="empty">Todavía no hay reportes en Cusco.</p>}
        </section>}
        {section === 'reports' && <section>
          <div className="dash-toolbar"><div><h2>Denuncias de publicaciones</h2><p>Revisa denuncias pendientes. Bloquear retira definitivamente la publicación; descartar devuelve su disponibilidad si no quedan otras denuncias.</p></div><button type="button" className="outline-button" disabled={loading || saving} onClick={() => void refreshAdminData()}>Actualizar</button></div>
          <FormField label="Motivo obligatorio de resolución" placeholder="Indica por qué bloqueas la publicación o descartas la denuncia" value={listingReportReason} onChange={setListingReportReason} />
          <div className="admin-list">{listingReports.map(report => (
            <article className="admin-row" key={report.id}>
              <div className="admin-user"><span className="req-avatar"><Icon name="shield" /></span><div><b>{report.pet.name || report.pet.species} · publicación #{report.pet.id}</b><small>Denunciada por {report.reporter.name} · {new Date(report.createdAt).toLocaleString('es-PE')}</small><small>Publicada por {report.pet.publisher?.name ?? 'Usuario desconocido'} · {report.pet.publisher?.email ?? 'Sin correo'}</small><small className="adoption-review-note">Motivo de denuncia: {report.details}</small>{report.pet.description && <small>Descripción: {report.pet.description}</small>}</div></div>
              <div className="admin-report-actions"><button type="button" className="danger-outline" disabled={saving || listingReportReason.trim().length < 3} onClick={() => void reviewAdoptionReport(report, 'BLOCK')}>Quitar publicación</button><button type="button" className="outline-button" disabled={saving || listingReportReason.trim().length < 3} onClick={() => void reviewAdoptionReport(report, 'DISMISS')}>Descartar denuncia</button></div>
            </article>
          ))}</div>
          {loading && <p className="empty">Cargando denuncias…</p>}
          {!loading && !error && listingReports.length === 0 && <p className="empty">No hay denuncias pendientes de publicaciones.</p>}
        </section>}
      </div></main>
      {selectedPublication && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setSelectedPublication(null) }}>
        <form className="contact-modal admin-withdraw-modal" role="dialog" aria-modal="true" aria-labelledby="withdraw-publication-title" onSubmit={event => { event.preventDefault(); void withdrawPublication() }}>
          <button type="button" className="modal-close" onClick={() => setSelectedPublication(null)} disabled={saving} aria-label="Cerrar"><Icon name="x" size={16} /></button>
          <span className="modal-icon"><Icon name="paw" size={20} /></span>
          <h2 id="withdraw-publication-title">Retirar publicación</h2>
          <p className="modal-lead">La publicación de <b>{selectedPublication.name || `mascota #${selectedPublication.id}`}</b> dejará de mostrarse como disponible. Esta acción quedará en el registro de moderación.</p>
          <label className="modal-label" htmlFor="withdrawal-reason">Motivo obligatorio</label>
          <textarea id="withdrawal-reason" value={withdrawalReason} onChange={event => setWithdrawalReason(event.target.value)} maxLength={500} required placeholder="Explica el motivo de la retirada" />
          {withdrawalError && <p className="form-error" role="alert">{withdrawalError}</p>}
          <div className="admin-withdraw-actions"><button type="button" className="outline-button" disabled={saving} onClick={() => setSelectedPublication(null)}>Cancelar</button><button type="submit" className="danger-outline" disabled={saving || withdrawalReason.trim().length < 3}>{saving ? 'Retirando…' : 'Retirar publicación'}</button></div>
        </form>
      </div>}
    </div>
  )
}

type GoogleIdClient = {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void
      renderButton: (container: HTMLElement, options: { theme: string; size: string; text: string; shape: string; width: number }) => void
    }
  }
}

function GoogleSignInButton({ clientId, disabled, onCredential, onError }: {
  clientId: string
  disabled: boolean
  onCredential: (credential: string) => void
  onError: (message: string) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const credentialHandler = useRef(onCredential)
  const errorHandler = useRef(onError)
  useEffect(() => { credentialHandler.current = onCredential }, [onCredential])
  useEffect(() => { errorHandler.current = onError }, [onError])
  useEffect(() => {
    if (!clientId || !containerRef.current) return
    let active = true
    const renderGoogleButton = () => {
      const google = (window as Window & { google?: GoogleIdClient }).google
      if (!active || !google || !containerRef.current) return
      containerRef.current.replaceChildren()
      google.accounts.id.initialize({
        client_id: clientId,
        callback: response => credentialHandler.current(response.credential)
      })
      google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(400, containerRef.current.clientWidth || 400)
      })
    }
    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.dataset.googleIdentity = 'true'
      script.addEventListener('load', renderGoogleButton)
      script.addEventListener('error', () => errorHandler.current('No se pudo cargar el inicio de sesión de Google.'))
      document.head.appendChild(script)
    } else if ((window as Window & { google?: GoogleIdClient }).google) {
      renderGoogleButton()
    } else {
      script.addEventListener('load', renderGoogleButton)
    }
    return () => {
      active = false
      script?.removeEventListener('load', renderGoogleButton)
    }
  }, [clientId])

  if (!clientId) {
    return <div className="google-signin"><button type="button" className="google-disabled" disabled>Continuar con Google</button><small>Configura el Client ID de Google para habilitar esta opción.</small></div>
  }
  return <div className={`google-signin ${disabled ? 'disabled' : ''}`}><div ref={containerRef} /></div>
}

function Auth({ onLogin, onHome }: { onLogin: (role: Role) => void; onHome: () => void }) {
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [role, setRole] = useState<'citizen' | 'vet'>('citizen')
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
  async function submit() {
    setBusy(true)
    setError('')
    try {
      if (tab === 'login') {
        const result = await api<{ data: { token: string; user: { role: string } } }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        })
        setToken(result.data.token)
        onLogin(toFrontendRole(result.data.user.role))
        return
      }

      const payload = role === 'citizen'
        ? { role: 'CITIZEN', name, email, password, phone }
        : { role: 'VET', name, email, password, phone, businessName, address }
      const result = await api<{ data: { token: string; user: { role: string } } }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      setToken(result.data.token)
      onLogin(toFrontendRole(result.data.user.role))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo completar la autenticación')
    } finally {
      setBusy(false)
    }
  }
  async function signInWithGoogle(credential: string) {
    setBusy(true)
    setError('')
    try {
      const payload = tab === 'login'
        ? { credential, mode: 'login' }
        : {
            credential,
            mode: 'register',
            role: role === 'citizen' ? 'CITIZEN' : 'VET',
            name: name.trim() || undefined,
            phone,
            ...(role === 'vet' ? { businessName, address } : {})
          }
      const result = await api<{ data: { token: string; user: { role: string } } }>('/auth/google', {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      setToken(result.data.token)
      onLogin(toFrontendRole(result.data.user.role))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo iniciar sesión con Google')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-visual"><img src={heroImage} alt="Reencuentro con una mascota en Cusco" /><div className="auth-overlay" /><div className="auth-logo"><Logo onClick={onHome} /></div><div className="auth-copy"><span className="auth-badge"><Icon name="paw" size={15} /> Comunidad pet-friendly de Cusco</span><h1>Encuentra, adopta y conecta con veterinarias locales.</h1><p>Todo lo que tu mascota necesita, más cerca de ti.</p><div className="value-list"><span><Icon name="check" /> Reportes con coincidencias inteligentes</span><span><Icon name="check" /> Adopciones responsables y seguras</span><span><Icon name="check" /> Veterinarias verificadas en tu zona</span></div></div></section>
      <section className="auth-form-wrap"><div className="mobile-auth-logo"><Logo onClick={onHome} /></div><div className="auth-card"><div className="auth-tabs"><button onClick={() => setTab('login')} className={tab === 'login' ? 'active' : ''}>Iniciar sesión</button><button onClick={() => setTab('register')} className={tab === 'register' ? 'active' : ''}>Crear cuenta</button></div>{tab === 'login' ? <><div className="auth-title"><h2>Qué bueno verte de nuevo</h2><p>Ingresa para continuar ayudando a tu comunidad.</p></div>      <FormField label="Correo electrónico" placeholder="tu@email.com" inputType="email" value={email} onChange={setEmail} /><FormField label="Contraseña" placeholder="Ingresa tu contraseña" password visible={visible} value={password} onChange={setPassword} toggle={() => setVisible(!visible)} /><div className="form-meta"><label><input type="checkbox" />Recordarme</label><button>¿Olvidaste tu contraseña?</button></div><button className="primary login-action" disabled={busy || !email || !password} onClick={submit}>{busy ? 'Ingresando…' : 'Iniciar sesión'}</button>{error && <p className="form-error" role="alert">{error}</p>}<div className="demo-divider"><span>o continúa con</span></div><GoogleSignInButton clientId={googleClientId} disabled={busy} onCredential={signInWithGoogle} onError={setError} /><small className="google-first-login-note">Si es tu primera vez, crearemos una cuenta de ciudadano automáticamente.</small></> : <><div className="auth-title compact"><h2>Crea tu cuenta</h2><p>Elige cómo quieres participar en la comunidad.</p></div><div className="role-cards"><button className={role === 'citizen' ? 'selected' : ''} onClick={() => setRole('citizen')}><Icon name="user" /><span><b>Soy Ciudadano</b><small>Busco, adopto o reporto</small></span><i><Icon name="check" size={12} /></i></button><button className={role === 'vet' ? 'selected' : ''} onClick={() => setRole('vet')}><Icon name="vet" /><span><b>Soy Veterinaria</b><small>Gestiono una clínica</small></span><i><Icon name="check" size={12} /></i></button></div><div className="register-fields">{role === 'citizen' ? <>
        <FormField label="Nombre completo" placeholder="Tu nombre y apellido" value={name} onChange={setName} />
        <FormField label="Teléfono" placeholder="+51 999 999 999" value={phone} onChange={setPhone} />
        <FormField label="Correo electrónico" placeholder="tu@email.com" inputType="email" value={email} onChange={setEmail} />
        <FormField label="Contraseña" placeholder="Mínimo 8 caracteres" password value={password} onChange={setPassword} />
      </> : <>
        <div className="free-plan"><Icon name="sparkles" /><span><b>Incluye Plan Gratuito</b> Publica hasta 10 productos al mes.</span></div>
        <FormField label="Nombre del responsable" placeholder="Tu nombre completo" value={name} onChange={setName} />
        <FormField label="Nombre comercial de la clínica" placeholder="Ej. Veterinaria Patitas" value={businessName} onChange={setBusinessName} />
        <FormField label="Teléfono" placeholder="+51 999 999 999" value={phone} onChange={setPhone} />
        <FormField label="Dirección exacta" placeholder="Calle y distrito" icon="pin" value={address} onChange={setAddress} />
        <FormField label="Correo electrónico" placeholder="contacto@clinica.com" inputType="email" value={email} onChange={setEmail} />
        <FormField label="Contraseña" placeholder="Mínimo 8 caracteres" password value={password} onChange={setPassword} />
      </>}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary login-action" disabled={busy || !email || !password || !name || !phone || (role === 'vet' && (!businessName || !address))} onClick={submit}>{busy ? 'Creando cuenta…' : 'Crear cuenta'}</button>
      <div className="demo-divider"><span>o regístrate con</span></div><GoogleSignInButton clientId={googleClientId} disabled={busy} onCredential={signInWithGoogle} onError={setError} />
        </>}</div><p className="legal">Al continuar, aceptas los <u>Términos</u> y la <u>Política de privacidad</u>.</p></section>
    </div>
  )
}

function FormField({ label, placeholder, password, visible, toggle, icon, value, onChange, inputType, readOnly }: { label: string; placeholder: string; password?: boolean; visible?: boolean; toggle?: () => void; icon?: IconName; value?: string; onChange?: (value: string) => void; inputType?: 'text' | 'email'; readOnly?: boolean }) {
  return <label className="form-field"><span>{label}</span><div>{icon && <Icon name={icon} size={17} />}<input type={password && !visible ? 'password' : inputType ?? 'text'} placeholder={placeholder} value={value} readOnly={readOnly} onChange={onChange ? event => onChange(event.target.value) : undefined} />{password && <button type="button" onClick={toggle}><Icon name="eye" size={17} /></button>}</div></label>
}

const toFrontendRole = (role: string): Role =>
  role === 'VET' ? 'vet' : role === 'ADMIN' ? 'admin' : role === 'MODERATOR' ? 'mod' : 'citizen'

function ApiStatus() {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => { api('/health').then(() => setOk(true)).catch(() => setOk(false)) }, [])
  return <span className={`api-status ${ok === null ? '' : ok ? 'ok' : 'down'}`}>{ok === null ? 'Conectando con la API…' : ok ? 'API conectada' : 'API sin conexión'}</span>
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('reports')
  const [role, setRole] = useState<Role | null>(null)
  const [creating, setCreating] = useState(false)
  const [reportsVersion, setReportsVersion] = useState(0)
  const [adoptionInitialView, setAdoptionInitialView] = useState<'available' | 'mine'>('available')
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null)
  const [locationError, setLocationError] = useState('')
  const [locating, setLocating] = useState(false)
  const [radiusKm, setRadiusKm] = useState(5)
  const withHeader = !['dashboard', 'admin', 'auth'].includes(screen)
  useEffect(() => {
    if (!getToken()) return
    api<{ data: { role: string } }>('/users/me')
      .then(result => setRole(toFrontendRole(result.data.role)))
      .catch(() => { setToken(null); setRole(null) })
  }, [])
  function login(r: Role) {
    setRole(r)
    setScreen(r === 'vet' ? 'dashboard' : r === 'admin' ? 'admin' : r === 'mod' ? 'moderation' : 'reports')
  }
  function logout() { setToken(null); setRole(null); setScreen('reports') }
  function onCreate() { if (role) setCreating(true); else setScreen('auth') }
  function locateUser() {
    if (!navigator.geolocation) {
      setLocationError('Este navegador no permite obtener tu ubicación.')
      return
    }
    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(
      position => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        })
        setLocationError('')
        setLocating(false)
      },
      error => {
        setLocationError(error.code === 1
          ? 'Permite el acceso a tu ubicación para buscar cerca de ti.'
          : error.code === 3
            ? 'La solicitud de ubicación venció. Inténtalo nuevamente.'
            : 'No se pudo obtener tu ubicación. Se mostrarán resultados desde Cusco.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }
  function navigate(screenToOpen: Screen) {
    if (screenToOpen === 'api' && role !== 'admin') return
    if (screenToOpen === 'adoptions') setAdoptionInitialView('available')
    setScreen(screenToOpen)
  }
  function managePublications() {
    setAdoptionInitialView('mine')
    setScreen('adoptions')
  }
  // Solo ayuda visual: la autorización real por rol se verifica siempre en la API.
  return <>
    {withHeader && <Header screen={screen} navigate={navigate} role={role} onCreate={onCreate} onLogout={logout} location={userLocation} radiusKm={radiusKm} locating={locating} locationError={locationError} onLocate={locateUser} />}
    {screen === 'reports' && <Reports openMatch={() => setScreen('match')} refreshVersion={reportsVersion} role={role} onReportChanged={() => setReportsVersion(version => version + 1)} userLocation={userLocation} radiusKm={radiusKm} locating={locating} onRadiusChange={setRadiusKm} onLocate={locateUser} />}
    {screen === 'match' && <MatchScreen back={() => setScreen('reports')} role={role} />}
    {screen === 'adoptions' && <Adoptions role={role} goLogin={() => setScreen('auth')} refreshVersion={reportsVersion} initialView={adoptionInitialView} />}
    {screen === 'requests' && role === 'citizen' && <Requests />}
    {screen === 'account' && role === 'citizen' && <CitizenDashboard navigate={navigate} managePublications={managePublications} />}
    {screen === 'market' && <Market role={role} />}
    {screen === 'dashboard' && role === 'vet' && <Dashboard back={() => setScreen('reports')} />}
    {screen === 'admin' && role === 'admin' && <AdminDashboard back={() => setScreen('reports')} openModeration={() => setScreen('moderation')} />}
    {screen === 'moderation' && (role === 'mod' || role === 'admin') && <Moderation onBack={role === 'admin' ? () => setScreen('admin') : undefined} />}
    {screen === 'api' && role === 'admin' && <ApiModules />}
    {screen === 'auth' && <Auth onLogin={login} onHome={() => setScreen('reports')} />}
    {creating && <CreateReport close={() => setCreating(false)} onCreated={() => setReportsVersion(version => version + 1)} />}
    {role === 'admin' && <ApiStatus />}
  </>
}
