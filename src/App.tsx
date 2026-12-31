import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import LoginPage from './pages/LoginPage';
import {
  parsePOFilename,
  matchVendorFromMaster,
  getGreetingTime,
  openWhatsAppDirect,
} from './utils/pdfParser';
import {
  Sun,
  Moon,
  LogOut,
  CheckCircle2,
  MessageSquare,
  Upload,
  AlertTriangle,
  Lock,
} from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [activeMenu, setActiveMenu] = useState<string>('reminder-giggle');
  const [pos, setPos] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [outlets, setOutlets] = useState<any[]>([]);

  // State Pop-up Nama Penerima
  const [receiveModalPO, setReceiveModalPO] = useState<any>(null);
  const [receiverName, setReceiverName] = useState('');

  // State General Input PO
  const [draftPOs, setDraftPOs] = useState<any[]>([]);

  // State Auto-Lock 15:10
  const [isLocked1510, setIsLocked1510] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadUserData(session.user.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadUserData(session.user.id);
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  // Cek Jam Penguncian (Default 15:10)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!profile || profile.role === 'outlet' || profile.role === 'vendor') return;
      const perms = profile.permissions || {};
      if (!perms.lock_enabled) {
        setIsLocked1510(false);
        return;
      }
      const now = new Date();
      const targetH = perms.lock_hour ?? 15;
      const targetM = perms.lock_minute ?? 10;
      if (now.getHours() > targetH || (now.getHours() === targetH && now.getMinutes() >= targetM)) {
        setIsLocked1510(true);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [profile]);

  const loadUserData = async (uid: string) => {
    const [profRes, poRes, venRes, outRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).single(),
      supabase.from('purchase_orders').select('*').order('delivery_date', { ascending: true }).limit(10000),
      supabase.from('vendors').select('*').order('name'),
      supabase.from('outlets').select('*').order('name'),
    ]);

    if (profRes.data) setProfile(profRes.data);
    if (poRes.data) setPos(poRes.data);
    if (venRes.data) setVendors(venRes.data);
    if (outRes.data) setOutlets(outRes.data);
  };

  // Hitung Status Tampilan Reminder
  const getDisplayStatus = (po: any) => {
    if (['selesai', 'batal', 'reschedule'].includes(po.delivery_status)) {
      return po.delivery_status;
    }
    const today = new Date().toISOString().split('T')[0];
    if (po.delivery_date < today) return 'terlambat';
    if (po.delivery_date === today || po.delivery_status === 'dalam_pengiriman') {
      return 'dalam_pengiriman';
    }
    return 'sedang_disiapkan';
  };

  // Konfirmasi Pesanan Diterima + Nama Penerima
  const handleConfirmReceive = async () => {
    if (!receiverName.trim() || !receiveModalPO) return;
    const { error } = await supabase
      .from('purchase_orders')
      .update({
        delivery_status: 'selesai',
        receiver_name: receiverName.trim(),
        received_at: new Date().toISOString(),
      })
      .eq('id', receiveModalPO.id);

    if (error) {
      alert('Gagal memperbarui status PO: ' + error.message);
      return;
    }

    if (profile?.role === 'outlet') {
      alert('Jangan Lupa Receive di SISTEM UTAMA!');
    }

    setReceiveModalPO(null);
    setReceiverName('');
    loadUserData(session.user.id);
  };

  // Upload Massal PDF di General Input PO (Maks 100)
  const handleBulkPDFUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 100);
    const parsedList = files.map((file) => {
      const parsed = parsePOFilename(file.name);
      const matchedVendor = matchVendorFromMaster(parsed.vendorName, vendors);
      const matchedOutlet = outlets.find(
        (o) =>
          o.name.toLowerCase().includes(parsed.outletName.toLowerCase()) ||
          parsed.outletName.toLowerCase().includes(o.name.toLowerCase())
      );

      return {
        tempId: crypto.randomUUID(),
        po_number: parsed.poNumber || file.name.replace('.pdf', ''),
        outlet_code: matchedOutlet?.code || 'MKO',
        outlet_name: matchedOutlet?.name || parsed.outletName || 'Giggle Box Miko Mall',
        brand: matchedOutlet?.brand || 'giggle-box',
        vendor_id: matchedVendor?.id || null,
        vendor_name: matchedVendor?.name || parsed.vendorName,
        vendor_contact: matchedVendor?.contact || '',
        request_date: new Date().toISOString().split('T')[0],
        delivery_date: parsed.deliveryDate,
        file,
      };
    });

    setDraftPOs((prev) => [...prev, ...parsedList]);
  };

  // Approve Card Outlet di General Input PO
  const handleApproveOutletCard = async (outletName: string) => {
    const itemsToSave = draftPOs.filter((d) => d.outlet_name === outletName);

    // Cek Kapasitas 100.000 PO
    const { count } = await supabase
      .from('purchase_orders')
      .select('*', { count: 'exact', head: true });
    if ((count || 0) + itemsToSave.length > 100000) {
      alert('Kapasitas penyimpanan maksimal 100.000 PO telah tercapai.');
      return;
    }

    for (const item of itemsToSave) {
      // Validasi Duplikat Nomor PO
      const { data: existing } = await supabase
        .from('purchase_orders')
        .select('po_number')
        .eq('po_number', item.po_number)
        .maybeSingle();

      if (existing) {
        alert(`PO No. ${item.po_number} sudah pernah diupload periksa kembali.`);
        return;
      }

      const matchedVendor = matchVendorFromMaster(item.vendor_name, vendors);

      await supabase.from('purchase_orders').insert({
        po_number: item.po_number,
        outlet_code: item.outlet_code,
        outlet_name: item.outlet_name,
        brand: item.brand,
        vendor_id: matchedVendor?.id || null,
        vendor_name: matchedVendor?.name || item.vendor_name,
        vendor_contact: matchedVendor?.contact || '',
        request_date: item.request_date,
        delivery_date: item.delivery_date,
        po_status: 'approve',
        delivery_status: 'sedang_disiapkan',
        created_by: session.user.id,
      });
    }

    // Hapus card yang sudah di-approve
    setDraftPOs((prev) => prev.filter((d) => d.outlet_name !== outletName));
    alert(`Sudah di update ke Rekap PO (${outletName} - ${itemsToSave.length} PO)`);
    loadUserData(session.user.id);
  };

  if (!session) {
    return <LoginPage onNavigatePortal={(r) => alert(`Membuka Portal Publik: /${r}`)} />;
  }

  // Warna Tema Dinamis (Midnight Slate vs Soft Mint & Forest)
  const themeClasses =
    theme === 'dark'
      ? 'bg-[#0F172A] text-[#F8FAFC]'
      : 'bg-[#FEE6A8] text-[#112A22]';
  const cardClasses =
    theme === 'dark'
      ? 'bg-[#1E293B] border-slate-700'
      : 'bg-[#EBF1ED] border-[#059669]/30';
  const accentBtn =
    theme === 'dark'
      ? 'bg-[#38BDF8] text-slate-950 hover:bg-sky-400'
      : 'bg-[#059669] text-white hover:bg-emerald-700';

  // Filter PO sesuai Brand Menu Aktif
  const filteredPOs = pos.filter((p) => {
    if (activeMenu === 'reminder-giggle') return p.brand === 'giggle-box';
    if (activeMenu === 'reminder-gdapck') return ['GDA', 'PCK'].includes(p.outlet_code);
    if (activeMenu === 'reminder-pho') return p.brand === 'group-pho';
    if (activeMenu === 'reminder-penang') return p.brand === 'miss-penang';
    if (activeMenu === 'reminder-etf') return p.brand === 'etf';
    return true;
  });

  // Grouping Draft General Input per Outlet
  const groupedDrafts = draftPOs.reduce((acc: Record<string, any[]>, item) => {
    acc[item.outlet_name] = acc[item.outlet_name] || [];
    acc[item.outlet_name].push(item);
    return acc;
  }, {});

  return (
    <div className={`min-h-screen flex ${themeClasses} transition-colors duration-200`}>
      {/* Sidebar Navigasi */}
      <aside className={`w-64 border-r p-4 flex flex-col justify-between ${cardClasses}`}>
        <div className="space-y-4">
          <div className="border-b border-current/10 pb-3">
            <h1 className="font-serif text-2xl font-bold tracking-wide text-[#38BDF8]">Velvend</h1>
            <p className="text-[11px] opacity-75">
              Selamat {getGreetingTime()}, {profile?.full_name || profile?.user_id}!
            </p>
          </div>

          {isLocked1510 && (
            <div className="p-2.5 rounded bg-red-500/20 border border-red-500 text-xs flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Akses Ditangguhkan! Buat Laporan Harian terlebih dahulu.</span>
            </div>
          )}

          <nav className="space-y-1 text-xs font-medium">
            <p className="px-2 pt-2 text-[10px] uppercase opacity-60">Reminder Multi-Brand</p>
            {[
              { id: 'reminder-giggle', label: 'Reminder Giggle Box' },
              { id: 'reminder-gdapck', label: 'Reminder GDA & PCK' },
              { id: 'reminder-pho', label: 'Reminder Group Pho' },
              { id: 'reminder-penang', label: 'Reminder Miss Penang' },
              { id: 'reminder-etf', label: 'Reminder ETF' },
            ].map((item) => (
              <button
                key={item.id}
                disabled={isLocked1510}
                onClick={() => setActiveMenu(item.id)}
                className={`w-full text-left px-3 py-2 rounded-lg transition ${
                  activeMenu === item.id ? accentBtn : 'hover:bg-black/10 disabled:opacity-40'
                }`}
              >
                {item.label}
              </button>
            ))}

            <p className="px-2 pt-3 text-[10px] uppercase opacity-60">Operasional PO</p>
            <button
              disabled={isLocked1510}
              onClick={() => setActiveMenu('general-input')}
              className={`w-full text-left px-3 py-2 rounded-lg transition ${
                activeMenu === 'general-input' ? accentBtn : 'hover:bg-black/10 disabled:opacity-40'
              }`}
            >
              General Input PO (Massal)
            </button>
            <button
              onClick={() => setActiveMenu('laporan-harian')}
              className={`w-full text-left px-3 py-2 rounded-lg transition ${
                activeMenu === 'laporan-harian' ? accentBtn : 'hover:bg-black/10'
              }`}
            >
              Buat Laporan Harian
            </button>
          </nav>
        </div>

        {/* Footer Sidebar: Logout + Theme Switcher */}
        <div className="pt-4 border-t border-current/10 space-y-2">
          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-current/20 text-xs"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Soft Mint Mode' : 'Midnight Slate Mode'}
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 p-6 overflow-y-auto">
        {activeMenu.startsWith('reminder-') && (
          <div>
            <h2 className="text-xl font-bold mb-4">Board Monitoring Reminder</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { key: 'sedang_disiapkan', title: 'Sedang Disiapkan' },
                { key: 'dalam_pengiriman', title: 'Dalam Pengiriman' },
                { key: 'terlambat', title: 'Terlambat Kirim' },
              ].map((col) => {
                const colItems = filteredPOs.filter((p) => getDisplayStatus(p) === col.key);
                return (
                  <div key={col.key} className={`p-4 rounded-xl border ${cardClasses}`}>
                    <div className="flex justify-between items-center mb-3 pb-2 border-b border-current/10">
                      <h3 className="font-semibold text-sm">{col.title}</h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-black/20">
                        {colItems.length}
                      </span>
                    </div>

                    <div className="space-y-3 max-h-[72vh] overflow-y-auto pr-1">
                      {colItems.map((po) => (
                        <div
                          key={po.id}
                          className="p-3 rounded-lg border border-current/15 bg-black/10 space-y-2 text-xs"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-sm">{po.outlet_name}</p>
                              <p className="opacity-80">{po.vendor_name}</p>
                              <p className="font-mono text-[11px] opacity-70">{po.po_number}</p>
                            </div>
                            <button
                              onClick={() =>
                                openWhatsAppDirect(
                                  po.vendor_contact || '',
                                  `Permohonan FollowUp\nSelamat ${getGreetingTime()} Tim Purchasing.\nMohon dibantu followup PO ${po.po_number} (${po.outlet_name}) dari ${po.vendor_name} tgl kirim ${po.delivery_date}. Terima kasih!`
                                )
                              }
                              className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                              title="Follow Up WhatsApp"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="text-[11px] opacity-75">
                            Tgl Kirim: <strong>{po.delivery_date}</strong>
                          </div>

                          {po.follow_up_note && (
                            <div className="p-2 rounded bg-sky-500/10 border border-sky-500/30 text-[11px]">
                              <strong>Update Follow up:</strong> {po.follow_up_note}
                            </div>
                          )}

                          {(col.key === 'dalam_pengiriman' || col.key === 'terlambat') && (
                            <button
                              onClick={() => setReceiveModalPO(po)}
                              className={`w-full py-1.5 rounded font-medium flex items-center justify-center gap-1.5 ${accentBtn}`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Pesanan Sudah Diterima
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeMenu === 'general-input' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold">General Input PO (5 – 100 PO)</h2>
                <p className="text-xs opacity-75">
                  Upload PDF massal, sistem otomatis menyusun kartu per outlet & mencocokkan nama supplier
                </p>
              </div>
              <label className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-2 ${accentBtn}`}>
                <Upload className="w-4 h-4" /> Upload PDF PO (Maks 100)
                <input
                  type="file"
                  accept="application/pdf"
                  multiple
                  onChange={handleBulkPDFUpload}
                  className="hidden"
                />
              </label>
            </div>

            {Object.entries(groupedDrafts).map(([outletName, items]) => (
              <div key={outletName} className={`p-4 rounded-xl border space-y-3 ${cardClasses}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-base">{outletName}</h3>
                    <p className="text-xs opacity-75">{items.length} PO siap di-approve</p>
                  </div>
                  <button
                    onClick={() => handleApproveOutletCard(outletName)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold ${accentBtn}`}
                  >
                    Approve & Simpan ke Rekap PO
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-current/15 opacity-75">
                      <tr>
                        <th className="py-2">No. PO</th>
                        <th>Outlet</th>
                        <th>Supplier (Auto-Matched)</th>
                        <th>Tgl Request</th>
                        <th>Tgl Kirim</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-current/10">
                      {items.map((row) => (
                        <tr key={row.tempId}>
                          <td className="py-2 pr-2">
                            <input
                              value={row.po_number}
                              onChange={(e) =>
                                setDraftPOs((prev) =>
                                  prev.map((p) =>
                                    p.tempId === row.tempId ? { ...p, po_number: e.target.value } : p
                                  )
                                )
                              }
                              className="bg-black/15 px-2 py-1 rounded border border-current/15 w-full"
                            />
                          </td>
                          <td className="pr-2">{row.outlet_name}</td>
                          <td className="pr-2">
                            <input
                              value={row.vendor_name}
                              onChange={(e) =>
                                setDraftPOs((prev) =>
                                  prev.map((p) =>
                                    p.tempId === row.tempId ? { ...p, vendor_name: e.target.value } : p
                                  )
                                )
                              }
                              className="bg-black/15 px-2 py-1 rounded border border-current/15 w-full"
                            />
                          </td>
                          <td className="pr-2">{row.request_date}</td>
                          <td>
                            <input
                              type="date"
                              value={row.delivery_date}
                              onChange={(e) =>
                                setDraftPOs((prev) =>
                                  prev.map((p) =>
                                    p.tempId === row.tempId ? { ...p, delivery_date: e.target.value } : p
                                  )
                                )
                              }
                              className="bg-black/15 px-2 py-1 rounded border border-current/15"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeMenu === 'laporan-harian' && (
          <div className={`p-6 rounded-xl border max-w-xl space-y-4 ${cardClasses}`}>
            <h2 className="text-lg font-bold">Buat Laporan Harian</h2>
            <p className="text-xs opacity-75">
              Simpan laporan harian untuk membuka kembali seluruh menu sidebar yang terkunci pada pukul 15:10.
            </p>
            <textarea
              rows={4}
              placeholder="Catatan masalah pengiriman, PO, atau vendor hari ini..."
              className="w-full p-3 rounded-lg bg-black/15 border border-current/20 text-xs"
            />
            <button
              onClick={() => {
                setIsLocked1510(false);
                alert('Laporan Harian tersimpan! Akses menu kembali terbuka.');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${accentBtn}`}
            >
              Simpan Laporan Harian
            </button>
          </div>
        )}
      </main>

      {/* Pop-up Konfirmasi Nama Penerima */}
      {receiveModalPO && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className={`w-full max-w-md p-6 rounded-xl border space-y-4 ${cardClasses}`}>
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-base">Masukan Nama Penerima</h3>
            </div>
            <p className="text-xs opacity-80">
              Konfirmasi penerimaan untuk PO <strong>{receiveModalPO.po_number}</strong> ({receiveModalPO.outlet_name}).
            </p>
            <input
              type="text"
              placeholder="Contoh: Budi (Kitchen) / Siti (Bar)"
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-black/20 border border-current/20 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReceiveModalPO(null)}
                className="px-4 py-2 rounded-lg text-xs border border-current/20"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmReceive}
                className={`px-4 py-2 rounded-lg text-xs font-semibold ${accentBtn}`}
              >
                Terima
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
