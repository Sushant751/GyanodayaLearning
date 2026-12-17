import { useEffect, useState } from 'react';
import {
  Fingerprint,
  Wallet,
  PlusCircle,
  Trash2,
  Save,
  Lock,
  Unlock,
  CheckCircle2,
  RefreshCw,
  Clock,
  ShieldAlert,
  Pencil,
  X,
} from 'lucide-react';
import api from '../services/api';

function getCurrentYearMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export default function HrPayrollSection({ mode, notify }) {
  // ==================== BIOMETRIC STATE ====================
  const [devices, setDevices] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [punches, setPunches] = useState([]);
  const [deviceForm, setDeviceForm] = useState({
    id: 0,
    deviceName: '',
    brand: 'eSSL',
    serialNumber: '',
    connectionMode: 'CloudPush',
    ipAddress: '192.168.1.201',
    port: 4370,
    branchLocation: 'Main Center',
    apiKey: '',
    isActive: true,
  });
  const [editingMapUserId, setEditingMapUserId] = useState(null);
  const [mapForm, setMapForm] = useState({
    userId: 0,
    biometricEnrollId: '',
    baseMonthlySalary: 25000,
    shiftStart: '09:30',
    shiftEnd: '18:30',
    graceMinutes: 15,
    isActive: true,
  });
  const [punchForm, setPunchForm] = useState({
    userId: '',
    deviceId: '',
    punchType: 'IN',
    verifyMode: 'Fingerprint',
  });

  // ==================== PAYROLL STATE ====================
  const [payMonth, setPayMonth] = useState(getCurrentYearMonth());
  const [workingDays, setWorkingDays] = useState(26);
  const [payrollData, setPayrollData] = useState({ run: null, items: [], auditLogs: [] });
  const [editingItem, setEditingItem] = useState(null);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadBiometric = async () => {
    const [devRes, mapRes, punchRes] = await Promise.all([
      api.get('/payroll/biometric/devices').catch(() => ({ data: [] })),
      api.get('/payroll/biometric/mappings').catch(() => ({ data: [] })),
      api.get('/payroll/biometric/punches').catch(() => ({ data: [] })),
    ]);
    setDevices(devRes.data || []);
    setMappings(mapRes.data || []);
    setPunches(punchRes.data || []);
    if (mapRes.data?.length > 0 && !punchForm.userId) {
      setPunchForm((p) => ({ ...p, userId: String(mapRes.data[0].userId) }));
    }
  };

  const loadPayroll = async (targetMonth = payMonth) => {
    const { data } = await api.get(`/payroll/runs/${encodeURIComponent(targetMonth)}`);
    setPayrollData(data || { run: null, items: [], auditLogs: [] });
  };

  useEffect(() => {
    if (mode === 'biometric') loadBiometric();
    else loadPayroll(payMonth);
  }, [mode, payMonth]);

  // ==================== BIOMETRIC HANDLERS ====================
  const handleSaveDevice = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/payroll/biometric/devices', {
      ...deviceForm,
      port: Number(deviceForm.port || 4370),
    });
    notify(data.message || 'Biometric device saved!');
    setDeviceForm({
      id: 0,
      deviceName: '',
      brand: 'eSSL',
      serialNumber: '',
      connectionMode: 'CloudPush',
      ipAddress: '192.168.1.201',
      port: 4370,
      branchLocation: 'Main Center',
      apiKey: '',
      isActive: true,
    });
    await loadBiometric();
  };

  const handleDeleteDevice = async (dev) => {
    if (!window.confirm(`Remove biometric device "${dev.deviceName}"?`)) return;
    await api.delete(`/payroll/biometric/devices/${dev.id}`);
    notify(`Removed device "${dev.deviceName}".`);
    await loadBiometric();
  };

  const handleSaveMapping = async (e) => {
    e.preventDefault();
    const { data } = await api.put('/payroll/biometric/mappings', {
      ...mapForm,
      userId: Number(mapForm.userId),
      baseMonthlySalary: Number(mapForm.baseMonthlySalary || 0),
      graceMinutes: Number(mapForm.graceMinutes || 15),
    });
    notify(data.message || 'Employee biometric mapping saved!');
    setEditingMapUserId(null);
    await loadBiometric();
  };

  const handleRecordPunch = async (e) => {
    e.preventDefault();
    if (!punchForm.userId) return;
    const { data } = await api.post('/payroll/biometric/punches', {
      userId: Number(punchForm.userId),
      deviceId: punchForm.deviceId ? Number(punchForm.deviceId) : null,
      punchType: punchForm.punchType,
      verifyMode: punchForm.verifyMode,
      source: 'Manual',
    });
    notify(data.message || 'Punch recorded!');
    await loadBiometric();
  };

  // ==================== PAYROLL HANDLERS ====================
  const handleGeneratePayroll = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/payroll/runs/generate', {
        payMonth,
        workingDays: Number(workingDays || 26),
      });
      notify(data.message || 'Payroll generated!');
      await loadPayroll(payMonth);
    } catch (err) {
      notify(err.response?.data?.message || 'Could not generate payroll.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveItemEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      const { data } = await api.put(`/payroll/items/${editingItem.id}`, {
        presentDays: Number(editingItem.presentDays || 0),
        allowances: Number(editingItem.allowances || 0),
        deductions: Number(editingItem.deductions || 0),
      });
      notify(data.message || 'Payroll item updated!');
      setEditingItem(null);
      await loadPayroll(payMonth);
    } catch (err) {
      notify(err.response?.data?.message || 'Cannot edit locked payroll.');
    }
  };

  const handleApprovePayroll = async () => {
    if (!payrollData.run) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/payroll/runs/${payrollData.run.id}/approve`, {
        reason: 'Reviewed and approved by Admin',
      });
      notify(data.message);
      await loadPayroll(payMonth);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to approve payroll.');
    } finally {
      setBusy(false);
    }
  };

  const handleLockPayroll = async () => {
    if (!payrollData.run) return;
    if (!window.confirm(`Lock payroll for ${payMonth}? Once locked, edits are frozen until an Admin explicitly unlocks it with an audit reason.`)) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/payroll/runs/${payrollData.run.id}/lock`, {
        reason: 'Locked for salary disbursement and payslips',
      });
      notify(data.message);
      await loadPayroll(payMonth);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to lock payroll.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockPayroll = async (e) => {
    e.preventDefault();
    if (!payrollData.run || unlockReason.trim().length < 3) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/payroll/runs/${payrollData.run.id}/unlock`, {
        reason: unlockReason.trim(),
      });
      notify(data.message);
      setUnlockReason('');
      setUnlockModalOpen(false);
      await loadPayroll(payMonth);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to unlock payroll.');
    } finally {
      setBusy(false);
    }
  };

  // ==================== RENDER: BIOMETRIC CONFIG ====================
  if (mode === 'biometric') {
    const pushEndpoint = `${window.location.origin}/api/payroll/biometric/push`;
    return (
      <div style={{ display: 'grid', gap: 22 }}>
        <div className="card" style={{ padding: 22 }}>
          <h1 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Fingerprint size={22} color="#7dd3fc" /> Biometric Device &amp; Attendance Configuration
          </h1>
          <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 14 }}>
            Register eSSL / ZKTeco / Hikvision biometric devices, map staff Enroll IDs &amp; monthly salaries, and sync attendance punches directly into Payroll.
          </p>
          <div
            style={{
              background: 'rgba(125, 211, 252, 0.08)',
              border: '1px solid rgba(125, 211, 252, 0.28)',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: '0.82rem',
              color: '#e2e8f0',
            }}
          >
            <strong>Cloud Push Endpoint (ADMS / Webhook):</strong>{' '}
            <code style={{ color: '#7dd3fc' }}>POST {pushEndpoint}</code> (Header:{' '}
            <code style={{ color: '#fbbf24' }}>X-Device-Key: &lt;Device ApiKey&gt;</code>)
          </div>
        </div>

        {/* Add / Edit Biometric Device */}
        <form className="card" onSubmit={handleSaveDevice}>
          <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <PlusCircle size={18} color="#34d399" /> {deviceForm.id ? 'Edit Biometric Device' : 'Add Biometric Device'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            <div className="form-group">
              <label>Device Name</label>
              <input className="text-input" required placeholder="e.g. Main Gate eSSL" value={deviceForm.deviceName} onChange={(e) => setDeviceForm({ ...deviceForm, deviceName: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Brand</label>
              <select className="select-input" value={deviceForm.brand} onChange={(e) => setDeviceForm({ ...deviceForm, brand: e.target.value })}>
                <option value="eSSL">eSSL</option>
                <option value="ZKTeco">ZKTeco</option>
                <option value="Hikvision">Hikvision</option>
                <option value="Matrix">Matrix</option>
                <option value="Realtime">Realtime</option>
              </select>
            </div>
            <div className="form-group">
              <label>Device Serial Number (SN)</label>
              <input className="text-input" required placeholder="e.g. ESSL-2026-001" value={deviceForm.serialNumber} onChange={(e) => setDeviceForm({ ...deviceForm, serialNumber: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Connection Mode</label>
              <select className="select-input" value={deviceForm.connectionMode} onChange={(e) => setDeviceForm({ ...deviceForm, connectionMode: e.target.value })}>
                <option value="CloudPush">Cloud Push (ADMS / Webhook)</option>
                <option value="LanPull">Local LAN TCP/IP (Port 4370)</option>
              </select>
            </div>
            <div className="form-group">
              <label>LAN IP Address</label>
              <input className="text-input" placeholder="192.168.1.201" value={deviceForm.ipAddress} onChange={(e) => setDeviceForm({ ...deviceForm, ipAddress: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Port</label>
              <input className="text-input" type="number" value={deviceForm.port} onChange={(e) => setDeviceForm({ ...deviceForm, port: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Branch / Location</label>
              <input className="text-input" placeholder="Main Center" value={deviceForm.branchLocation} onChange={(e) => setDeviceForm({ ...deviceForm, branchLocation: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Device API Key (blank = auto)</label>
              <input className="text-input" placeholder="Auto-generated if empty" value={deviceForm.apiKey} onChange={(e) => setDeviceForm({ ...deviceForm, apiKey: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="btn btn-emerald btn-sm">
              <Save size={15} /> Save Biometric Device
            </button>
            {deviceForm.id > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeviceForm({ ...deviceForm, id: 0, deviceName: '', serialNumber: '' })}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* Registered Devices List */}
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Registered Biometric Devices ({devices.length})</h3>
          {devices.length === 0 ? (
            <p style={{ fontSize: '0.86rem', color: '#94a3b8' }}>No biometric devices configured yet.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.06)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                    <th style={{ padding: '10px 12px' }}>Device</th>
                    <th style={{ padding: '10px 12px' }}>Serial / Mode</th>
                    <th style={{ padding: '10px 12px' }}>IP : Port</th>
                    <th style={{ padding: '10px 12px' }}>API Key</th>
                    <th style={{ padding: '10px 12px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.map((d) => (
                    <tr key={d.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <strong>{d.deviceName}</strong>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{d.brand} • {d.branchLocation || 'Main'}</div>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <code>{d.serialNumber}</code>
                        <div><span className="badge badge-purple">{d.connectionMode}</span></div>
                      </td>
                      <td style={{ padding: '10px 12px' }}>{d.ipAddress || '—'}:{d.port}</td>
                      <td style={{ padding: '10px 12px' }}><code style={{ color: '#fbbf24' }}>{d.apiKey}</code></td>
                      <td style={{ padding: '10px 12px', display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setDeviceForm({ ...d, ipAddress: d.ipAddress || '', branchLocation: d.branchLocation || '' })}>
                          <Pencil size={13} />
                        </button>
                        <button type="button" className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.24)', color: '#fecaca' }} onClick={() => handleDeleteDevice(d)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Employee Biometric ID & Base Salary Mapping */}
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Staff / Instructor Biometric &amp; Salary Mapping ({mappings.length})</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.06)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                  <th style={{ padding: '10px 12px' }}>Staff Member</th>
                  <th style={{ padding: '10px 12px' }}>Biometric Enroll ID</th>
                  <th style={{ padding: '10px 12px' }}>Monthly Salary (₹)</th>
                  <th style={{ padding: '10px 12px' }}>Shift &amp; Grace</th>
                  <th style={{ padding: '10px 12px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((m) =>
                  editingMapUserId === m.userId ? (
                    <tr key={m.userId} style={{ background: 'rgba(56,189,248,0.1)' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700 }}>{m.fullName}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <input className="text-input" placeholder="e.g. 101" value={mapForm.biometricEnrollId} onChange={(e) => setMapForm({ ...mapForm, biometricEnrollId: e.target.value })} />
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <input className="text-input" type="number" min="0" value={mapForm.baseMonthlySalary} onChange={(e) => setMapForm({ ...mapForm, baseMonthlySalary: e.target.value })} />
                      </td>
                      <td style={{ padding: '10px 12px', display: 'flex', gap: 6 }}>
                        <input className="text-input" style={{ width: 80 }} value={mapForm.shiftStart} onChange={(e) => setMapForm({ ...mapForm, shiftStart: e.target.value })} />
                        <input className="text-input" style={{ width: 80 }} value={mapForm.shiftEnd} onChange={(e) => setMapForm({ ...mapForm, shiftEnd: e.target.value })} />
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-emerald btn-sm" onClick={handleSaveMapping}><Save size={13} /> Save</button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingMapUserId(null)}><X size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={m.userId} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <strong>{m.fullName}</strong>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{m.role} • {m.email}</div>
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        {m.biometricEnrollId ? <code style={{ color: '#7dd3fc' }}>{m.biometricEnrollId}</code> : <span style={{ color: '#94a3b8' }}>Not Mapped</span>}
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 700, color: '#34d399' }}>₹{Number(m.baseMonthlySalary).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px' }}>{m.shiftStart} – {m.shiftEnd} ({m.graceMinutes}m grace)</td>
                      <td style={{ padding: '10px 12px' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setEditingMapUserId(m.userId);
                            setMapForm({
                              userId: m.userId,
                              biometricEnrollId: m.biometricEnrollId || `EMP-${m.userId}`,
                              baseMonthlySalary: m.baseMonthlySalary || 25000,
                              shiftStart: m.shiftStart || '09:30',
                              shiftEnd: m.shiftEnd || '18:30',
                              graceMinutes: m.graceMinutes ?? 15,
                              isActive: true,
                            });
                          }}
                        >
                          <Pencil size={13} /> Configure
                        </button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Record Test / Manual Punch + Recent Punch Logs */}
        <div className="split-landing">
          <form className="card" onSubmit={handleRecordPunch}>
            <h3 style={{ marginBottom: 12 }}>Record Manual / Test Attendance Punch</h3>
            <div className="form-group">
              <label>Staff Member</label>
              <select className="select-input" required value={punchForm.userId} onChange={(e) => setPunchForm({ ...punchForm, userId: e.target.value })}>
                {mappings.map((m) => (
                  <option key={m.userId} value={m.userId}>{m.fullName} ({m.role})</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label>Punch Type</label>
                <select className="select-input" value={punchForm.punchType} onChange={(e) => setPunchForm({ ...punchForm, punchType: e.target.value })}>
                  <option value="IN">IN</option>
                  <option value="OUT">OUT</option>
                </select>
              </div>
              <div className="form-group">
                <label>Verify Mode</label>
                <select className="select-input" value={punchForm.verifyMode} onChange={(e) => setPunchForm({ ...punchForm, verifyMode: e.target.value })}>
                  <option value="Fingerprint">Fingerprint</option>
                  <option value="Face">Face</option>
                  <option value="Card">RFID Card</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              <Fingerprint size={15} /> Log Attendance Punch
            </button>
          </form>

          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ marginBottom: 12 }}>Recent Attendance Punches ({punches.length})</h3>
            {punches.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>No punches recorded yet.</p>
            ) : (
              <div style={{ display: 'grid', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                {punches.slice(0, 15).map((p) => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', fontSize: '0.82rem' }}>
                    <div>
                      <strong>{p.fullName}</strong> <span className="badge badge-purple" style={{ marginLeft: 4 }}>{p.punchType}</span>
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{p.deviceName} • {p.verifyMode}</div>
                    </div>
                    <span style={{ color: '#cbd5e1', fontSize: '0.76rem' }}>{new Date(p.punchTime).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== RENDER: PAYROLL MANAGEMENT (APPROVE / LOCK / UNLOCK + AUDIT LOG) ====================
  const { run, items, auditLogs } = payrollData;
  const isLocked = run?.status === 'Locked';
  const isApproved = run?.status === 'Approved';

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {/* Header & Month Selector + Lifecycle Actions */}
      <div className="card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <Wallet size={22} color="#34d399" /> Payroll Management
            </h1>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Generate monthly payroll from biometric attendance, review &amp; approve, lock to freeze, or Admin-unlock with a mandatory audit reason.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="month"
              className="text-input"
              style={{ width: 165 }}
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
            />
            <input
              type="number"
              className="text-input"
              style={{ width: 95 }}
              min="1"
              max="31"
              title="Working Days"
              value={workingDays}
              onChange={(e) => setWorkingDays(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || isLocked}
              onClick={handleGeneratePayroll}
            >
              <RefreshCw size={14} /> {run ? 'Recalculate' : 'Generate Payroll'}
            </button>
          </div>
        </div>

        {/* Status Bar & Approve / Lock / Admin Unlock Controls */}
        {run && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
              padding: '14px 16px',
              borderRadius: 14,
              background: isLocked
                ? 'rgba(239, 68, 68, 0.14)'
                : isApproved
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(125, 211, 252, 0.1)',
              border: `1px solid ${isLocked ? 'rgba(248, 113, 113, 0.4)' : isApproved ? 'rgba(52, 211, 153, 0.4)' : 'rgba(125, 211, 252, 0.3)'}`,
            }}
          >
            <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Status</div>
                <strong style={{ fontSize: '1.05rem', color: isLocked ? '#fca5a5' : isApproved ? '#34d399' : '#7dd3fc' }}>
                  {isLocked ? '🔒 LOCKED (Frozen)' : isApproved ? '✓ APPROVED' : '✎ DRAFT'}
                </strong>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Staff Count</div>
                <strong style={{ fontSize: '1.05rem' }}>{run.totalEmployees}</strong>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Total Net Payout</div>
                <strong style={{ fontSize: '1.15rem', color: '#34d399' }}>₹{Number(run.totalNetPay).toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!isLocked && !isApproved && (
                <button type="button" className="btn btn-emerald btn-sm" disabled={busy} onClick={handleApprovePayroll}>
                  <CheckCircle2 size={15} /> Approve Payroll
                </button>
              )}
              {!isLocked && (
                <button type="button" className="btn btn-gold btn-sm" disabled={busy} onClick={handleLockPayroll}>
                  <Lock size={15} /> Lock Payroll
                </button>
              )}
              {isLocked && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'rgba(245, 158, 11, 0.25)', border: '1px solid rgba(251, 191, 36, 0.5)', color: '#fde68a' }}
                  onClick={() => setUnlockModalOpen((v) => !v)}
                >
                  <Unlock size={15} /> Admin Unlock Payroll
                </button>
              )}
            </div>
          </div>
        )}

        {/* Admin Unlock Reason Form */}
        {unlockModalOpen && isLocked && (
          <form
            onSubmit={handleUnlockPayroll}
            style={{
              marginTop: 14,
              padding: 16,
              borderRadius: 12,
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(251, 191, 36, 0.45)',
              display: 'grid',
              gap: 10,
            }}
          >
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#fde68a', fontSize: '0.9rem' }}>
              <ShieldAlert size={16} /> Admin Unlock — Mandatory Audit Reason Required
            </strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="text-input"
                style={{ flex: 1, minWidth: 240 }}
                required
                minLength={3}
                placeholder="e.g. Correcting overtime allowance before bank transfer..."
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
              />
              <button type="submit" className="btn btn-gold btn-sm" disabled={busy}>
                <Unlock size={14} /> Confirm Unlock
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setUnlockModalOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Payroll Items Table */}
      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ marginBottom: 14 }}>Monthly Payroll Sheet ({payMonth})</h3>
        {!run ? (
          <p style={{ fontSize: '0.88rem', color: '#94a3b8' }}>
            No payroll generated for <strong>{payMonth}</strong> yet. Click <strong>Generate Payroll</strong> above.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.06)', textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                  <th style={{ padding: '10px 12px' }}>Employee</th>
                  <th style={{ padding: '10px 12px' }}>Present / Working</th>
                  <th style={{ padding: '10px 12px' }}>Base Salary</th>
                  <th style={{ padding: '10px 12px' }}>Allowances (+)</th>
                  <th style={{ padding: '10px 12px' }}>Deductions (-)</th>
                  <th style={{ padding: '10px 12px' }}>Net Pay</th>
                  <th style={{ padding: '10px 12px' }}>Edit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) =>
                  editingItem?.id === item.id ? (
                    <tr key={item.id} style={{ background: 'rgba(56,189,248,0.1)' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700 }}>{item.fullName}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <input className="text-input" type="number" min="0" max={item.workingDays} style={{ width: 75 }} value={editingItem.presentDays} onChange={(e) => setEditingItem({ ...editingItem, presentDays: e.target.value })} /> / {item.workingDays}
                      </td>
                      <td style={{ padding: '10px 12px' }}>₹{Number(item.baseSalary).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <input className="text-input" type="number" min="0" style={{ width: 95 }} value={editingItem.allowances} onChange={(e) => setEditingItem({ ...editingItem, allowances: e.target.value })} />
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <input className="text-input" type="number" min="0" style={{ width: 95 }} value={editingItem.deductions} onChange={(e) => setEditingItem({ ...editingItem, deductions: e.target.value })} />
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: '#34d399' }}>
                        ₹{Math.max(0, Number(item.baseSalary) + Number(editingItem.allowances || 0) - Number(editingItem.deductions || 0)).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '10px 12px', display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-emerald btn-sm" onClick={handleSaveItemEdit}><Save size={13} /></button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingItem(null)}><X size={13} /></button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <strong>{item.fullName}</strong>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{item.role}</div>
                      </td>
                      <td style={{ padding: '10px 12px' }}>{item.presentDays} / {item.workingDays} days</td>
                      <td style={{ padding: '10px 12px' }}>₹{Number(item.baseSalary).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px', color: '#34d399' }}>+₹{Number(item.allowances).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px', color: '#f87171' }}>-₹{Number(item.deductions).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: '#f8fafc' }}>₹{Number(item.netPay).toLocaleString('en-IN')}</td>
                      <td style={{ padding: '10px 12px' }}>
                        {isLocked ? (
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Lock size={12} /> Locked
                          </span>
                        ) : (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingItem({ ...item })}>
                            <Pencil size={13} /> Adjust
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Log Trail */}
      {auditLogs.length > 0 && (
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={17} color="#7dd3fc" /> Payroll Audit Trail ({auditLogs.length})
          </h3>
          <div style={{ display: 'grid', gap: 8 }}>
            {auditLogs.map((log) => (
              <div
                key={log.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.05)',
                  fontSize: '0.82rem',
                }}
              >
                <div>
                  <span className={`badge ${log.action === 'Locked' ? 'badge-bestseller' : log.action === 'Unlocked' ? 'badge-purple' : 'badge-free'}`} style={{ marginRight: 8 }}>
                    {log.action}
                  </span>
                  <strong>{log.performedBy}</strong> — <span style={{ color: '#cbd5e1' }}>{log.reason}</span>
                </div>
                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
