import { useEffect, useState } from 'react'
import { MODULES, services } from '../services/modules'
import { API_URL } from '../lib/api'

type Row = { state: 'ok' | 'error'; message: string }

export default function ApiModules() {
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [run, setRun] = useState(0)

  useEffect(() => {
    setRows({})
    MODULES.forEach(m => {
      services[m.key].status()
        .then(r => setRows(prev => ({ ...prev, [m.key]: { state: 'ok', message: r.message } })))
        .catch(e => setRows(prev => ({ ...prev, [m.key]: { state: 'error', message: e.message } })))
    })
  }, [run])

  const done = Object.keys(rows).length
  const ok = Object.values(rows).filter(r => r.state === 'ok').length

  return (
    <div className="page api-page">
      <p className="eyebrow">CONEXIÓN FRONTEND ↔ BACKEND</p>
      <h1>Estado de los módulos de la API</h1>
      <p className="req-sub">
        Consulta <code>{API_URL}/&lt;módulo&gt;</code> de cada módulo del backend. {done === 0 ? 'Probando…' : `${ok} de ${MODULES.length} responden correctamente.`}
      </p>
      <button className="primary small" onClick={() => setRun(run + 1)}>Probar de nuevo</button>
      <table className="api-table">
        <thead><tr><th>Módulo</th><th>Propuesta</th><th>Endpoint</th><th>Estado</th><th>Respuesta</th></tr></thead>
        <tbody>
          {MODULES.map(m => {
            const r = rows[m.key]
            return (
              <tr key={m.key}>
                <td><b>{m.label}</b></td>
                <td>{m.section}</td>
                <td><code>/api/{m.key}</code></td>
                <td><span className={`api-pill ${r ? r.state : ''}`}>{r ? (r.state === 'ok' ? 'OK' : 'Error') : '…'}</span></td>
                <td>{r?.message ?? ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
