import { useState, useEffect, useRef, Fragment } from "react";


const FONT = "'Sarabun', 'Inter', sans-serif";

// ── PDF helper — ใช้ <a> แทน window.open เพื่อหลีกเลี่ยง popup blocker ──────────
function openPdfUrl(url, name="document.pdf") {
  if(!url) return;
  try {
    // base64 dataURL → Blob → objectURL (Chrome blocks data: URLs in new tab)
    if(url.startsWith("data:")) {
      const [header, b64] = url.split(",");
      const mime = header.match(/:(.*?);/)?.[1] || "application/pdf";
      const bytes = atob(b64);
      const arr = new Uint8Array(bytes.length);
      for(let i=0; i<bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob = new Blob([arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      // เปิดแท็บใหม่ — ถ้าเบราว์เซอร์บล็อก popup ให้ดาวน์โหลดไฟล์แทน
      const w = window.open(blobUrl, "_blank");
      if(!w) {
        const a = document.createElement("a");
        a.href = blobUrl; a.download = name || "file";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        alert("เบราว์เซอร์บล็อกหน้าต่างใหม่ — ระบบดาวน์โหลดไฟล์ให้แทน (ดูในโฟลเดอร์ดาวน์โหลด)");
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
    } else {
      const a = document.createElement("a");
      a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
  } catch(e) {
    console.error("openPdfUrl error:", e);
    alert("เปิดไฟล์ไม่ได้ — ลองกด 'บันทึกไฟล์' แล้วเปิดจากเครื่องแทน");
  }
}

// ── Master Data ───────────────────────────────────────────────────────────────
const INIT_HOSPITALS = [
  // รพ. ที่ทำ Sleep Test + CPAP
  { id:"h1", name:"รพ. บางปะกอก 8",              short:"BPK 8",       city:"กรุงเทพฯ",    type:"private_ins",   cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h2", name:"รพ. บางปะกอก 3",              short:"BPK 3",       city:"กรุงเทพฯ",    type:"private_ins",   cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h3", name:"รพ. บางปะกอก สมุทรปราการ",    short:"BPK สมปก.",   city:"สมุทรปราการ", type:"private_ins",   cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h4", name:"รพ. ราษฎร์บูรณะ",             short:"ราษฎร์บูรณะ", city:"กรุงเทพฯ",    type:"private_ins",   cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h5", name:"รพ. สมิติเวช ศรีนครินทร์",    short:"สมิติเวช",    city:"กรุงเทพฯ",    type:"private_noins", cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h6", name:"รพ. โอเวอร์บรูค เชียงราย",    short:"โอเวอร์บรุ๊ค", city:"เชียงราย",   type:"private_noins", cap:1, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h7", name:"รพ. ราชพิพัฒน์",              short:"ราชพิพัฒน์",  city:"กรุงเทพฯ",    type:"government",    cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h8", name:"รพ. กรุงเทพ เชียงราย",         short:"กรุงเทพ ชร.", city:"เชียงราย",    type:"private_ins",   cap:2, psgPrice:5800, cpapOnly:false, pin:"" },
  { id:"h9", name:"รพ. ดีบุก ภูเก็ต",             short:"ดีบุก",       city:"ภูเก็ต",      type:"private_noins", cap:1, psgPrice:5800, cpapOnly:false, pin:"" },
  // รพ. ที่ขาย CPAP อย่างเดียว (ไม่ทำ Sleep Test)
  { id:"hc1", name:"รพ. จุฬาลงกรณ์",              short:"จุฬาฯ",       city:"กรุงเทพฯ",    type:"government",    cap:0, psgPrice:0,    cpapOnly:true  },
  { id:"hc2", name:"รพ. วิภาราม",                 short:"วิภาราม",     city:"กรุงเทพฯ",    type:"private_ins",   cap:0, psgPrice:0,    cpapOnly:true  },
  { id:"hc3", name:"รพ. พญาไท ศรีราชา",           short:"พญาไท ศรช.",  city:"ชลบุรี",      type:"private_ins",   cap:0, psgPrice:0,    cpapOnly:true  },
  { id:"hc4", name:"รพ. กรุงเทพ BHQ",             short:"BHQ",         city:"กรุงเทพฯ",    type:"private_ins",   cap:0, psgPrice:0,    cpapOnly:true  },
];

const INIT_TECHS = [
  { id:"st1", name:"ฐิติชญาน์ วุฒิศรัณย์พร", nick:"ฟิล์ม"   },
  { id:"st2", name:"ธิติพันธ์ หนองสระ",       nick:"ตั้ม"    },
  { id:"st3", name:"ชนภา สังข์ช่วย",          nick:"แอน"    },
  { id:"st4", name:"เบญจพร จิตต์พุทธคุณ",    nick:"ข้าวฟ่าง"},
  { id:"st5", name:"มนัสนันท์ กอมาตย์",       nick:"เอิร์น 1"},
  { id:"st6", name:"พจณิชา มูลทอง",           nick:"เอิร์น 2"},
];

const INIT_USERS = [
  { id:"admin",  name:"3N Admin",           role:"admin",  hospId:null },
  { id:"tech",   name:"3N Sleep Technician",role:"tech",   hospId:null },
  { id:"sales",  name:"3N Sales / ฝ่ายขาย", role:"sales",  hospId:null },
  // รพ. Sleep Test + CPAP
  { id:"h1",     name:"รพ. บางปะกอก 8",         role:"hospital", hospId:"h1"  },
  { id:"h4",     name:"รพ. ราษฎร์บูรณะ",        role:"hospital", hospId:"h4"  },
  { id:"h7",     name:"รพ. ราชพิพัฒน์",         role:"hospital", hospId:"h7"  },
  // รพ. CPAP-only (ไม่ทำ Sleep Test)
  { id:"hc1",    name:"รพ. จุฬาลงกรณ์",         role:"hospital", hospId:"hc1" },
  { id:"hc2",    name:"รพ. วิภาราม",             role:"hospital", hospId:"hc2" },
  { id:"hc3",    name:"รพ. พญาไท ศรีราชา",       role:"hospital", hospId:"hc3" },
  { id:"hc4",    name:"รพ. กรุงเทพ BHQ",         role:"hospital", hospId:"hc4" },
];


// ข้อมูล assign Tech เดือนมิถุนายน (ทดสอบ)
const SAMPLE_ASSIGNMENTS = {};
const SAMPLE_CHECKINS    = {};

// assignments backward-compatible helpers
// รองรับทั้ง old format ["techId"] และ new format [{id,hospId}]
const assignEntry  = (e) => typeof e === "string" ? { id:e, hospId:null } : e;
const assignIds    = (arr=[]) => arr.map(e=>assignEntry(e).id);
const assignHospId = (arr=[], techId) => {
  const e = arr.map(assignEntry).find(x=>x.id===techId);
  return e?.hospId||null;
};

const HOSP_TYPE_LABEL = { private_ins:"Private (มีประกัน)", private_noins:"Private (ไม่มีประกัน)", government:"รัฐบาล" };
const CPOOL = [
  { bg:"#dbeafe",text:"#1e40af",dot:"#3b82f6",soft:"#eff6ff" },
  { bg:"#dcfce7",text:"#166534",dot:"#22c55e",soft:"#f0fdf4" },
  { bg:"#fef9c3",text:"#854d0e",dot:"#eab308",soft:"#fefce8" },
  { bg:"#fce7f3",text:"#9d174d",dot:"#ec4899",soft:"#fdf2f8" },
  { bg:"#ede9fe",text:"#5b21b6",dot:"#8b5cf6",soft:"#f5f3ff" },
  { bg:"#ffedd5",text:"#7c2d12",dot:"#f97316",soft:"#fff7ed" },
  { bg:"#cffafe",text:"#155e75",dot:"#06b6d4",soft:"#ecfeff" },
  { bg:"#fef2f2",text:"#991b1b",dot:"#ef4444",soft:"#fef2f2" },
  { bg:"#f0fdf4",text:"#14532d",dot:"#16a34a",soft:"#f0fdf4" },
];
const TPOOL = [
  { bg:"#ede9fe",text:"#5b21b6",dot:"#7c3aed" },
  { bg:"#fce7f3",text:"#9d174d",dot:"#db2777" },
  { bg:"#dbeafe",text:"#1e40af",dot:"#7c3aed" },
  { bg:"#dcfce7",text:"#166534",dot:"#16a34a" },
  { bg:"#fef9c3",text:"#854d0e",dot:"#ca8a04" },
  { bg:"#ffedd5",text:"#7c2d12",dot:"#ea580c" },
];

const hc  = (id,arr) => CPOOL[arr.findIndex(h=>h.id===id) % CPOOL.length] || CPOOL[0];
const tc  = (id,arr) => TPOOL[arr.findIndex(t=>t.id===id) % TPOOL.length] || TPOOL[0];
const TM  = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const TMF = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const DAYS= ["อา","จ","อ","พ","พฤ","ศ","ส"];

const fmtDate  = s => {
  if(!s) return "—";
  const d=new Date(s);
  if(isNaN(d.getTime())) return s;
  const dd=String(d.getDate()).padStart(2,"0");
  const mm=String(d.getMonth()+1).padStart(2,"0");
  const yyyy=d.getFullYear()+543;
  return `${dd}/${mm}/${yyyy}`;
};
const initials = n => n.replace(/^(น\.ส\.|นาย|นาง|ด\.ญ\.|ด\.ช\.)/,"").trim().split(" ").slice(0,2).map(p=>p[0]||"").join("");
const TMSH = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const tinit    = n => n.trim().split(" ").map(p=>p[0]||"").join("").slice(0,2);
const mkds     = (y,m,d) => `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;

const T = {
  blue:"#6d28d9", blueM:"#7c3aed", blueL:"#f5f3ff", blueMid:"#ddd6fe",
  navy:"#2a0f5c", ink:"#1e293b", ink2:"#334155",
  muted:"#64748b", faint:"#94a3b8", ghost:"#cbd5e1",
  line:"rgba(15,23,42,0.07)", lineStrong:"rgba(15,23,42,0.13)",
  card:"#ffffff",
  surf:"#faf8ff",
  bg:"#f6f4fb",
  red:"#dc2626", redL:"#fee2e2",
  green:"#059669", greenL:"#d1fae5",
  amber:"#d97706", amberL:"#fef9c3",
  purple:"#7c3aed", purpleL:"#ede9fe",
};
const R  = { display:"flex",alignItems:"center" };
const FL = { display:"flex",flexDirection:"column" };

// ── Shared UI ──────────────────────────────────────────────────────────────────
function Avatar({ name, hospId, size=34, hospitals }) {
  const c = hc(hospId,hospitals);
  return <div style={{ width:size,height:size,borderRadius:"50%",background:c.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*.3,fontWeight:700,color:c.text,flexShrink:0 }}>{initials(name)}</div>;
}
function TAvatar({ tech, techs, size=26 }) {
  if(!tech) return null;
  const c = tc(tech.id,techs);
  return <div style={{ width:size,height:size,borderRadius:"50%",background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*.34,fontWeight:700,color:c.text,flexShrink:0 }}>{tinit(tech.name)}</div>;
}
function Btn({ children,onClick,disabled,variant="outline",full,small,style:s={} }) {
  const pad=small?"5px 12px":"10px 20px",fs=small?11:13;
  const base={ display:"flex",alignItems:"center",justifyContent:"center",gap:5,cursor:disabled?"not-allowed":"pointer",borderRadius:9,fontWeight:600,fontFamily:"inherit",width:full?"100%":"auto",border:"none",transition:"all .13s",...s };
  const v={
    primary:{ ...base,padding:pad,fontSize:fs,background:disabled?"#cbd5e1":"linear-gradient(135deg,#7c3aed,#6d28d9)",boxShadow:disabled?"none":"0 4px 12px -2px rgba(109,40,217,.4)",color:"#fff",opacity:disabled?.6:1 },
    outline:{ ...base,padding:pad,fontSize:fs,background:T.card,color:T.ink,border:`0.5px solid ${T.line}` },
    green:  { ...base,padding:pad,fontSize:fs,background:T.green,color:"#fff" },
    purple: { ...base,padding:pad,fontSize:fs,background:"#7c3aed",color:"#fff" },
    ghost:  { ...base,padding:pad,fontSize:fs,background:"transparent",color:T.muted },
    danger: { ...base,padding:pad,fontSize:fs,background:T.redL,color:T.red,border:`0.5px solid #fecaca` },
  };
  return <button onClick={onClick} disabled={disabled} style={v[variant]}>{children}</button>;
}

// ── Illustrations ─────────────────────────────────────────────────────────────
const IllustrationSleep = () => (
  <svg viewBox="0 0 400 320" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width:"100%",maxWidth:360 }}>
    {/* Moon */}
    <circle cx="320" cy="60" r="36" fill="#6d28d9" opacity=".15"/>
    <circle cx="334" cy="50" r="28" fill="#f0f4fa"/>
    {/* Stars */}
    {[[60,40],[100,28],[160,52],[200,30],[260,44],[80,80],[140,20]].map(([x,y],i)=>(
      <circle key={i} cx={x} cy={y} r={i%3===0?2.5:1.5} fill="#6d28d9" opacity={.3+i*.05}/>
    ))}
    {/* Bed base */}
    <rect x="40" y="220" width="320" height="60" rx="12" fill="#6d28d9" opacity=".12"/>
    <rect x="40" y="210" width="320" height="24" rx="8" fill="#6d28d9" opacity=".18"/>
    {/* Pillows */}
    <rect x="80" y="175" width="90" height="46" rx="14" fill="white" opacity=".95"/>
    <rect x="84" y="179" width="82" height="38" rx="11" fill="#e0e7ff"/>
    <rect x="230" y="175" width="90" height="46" rx="14" fill="white" opacity=".95"/>
    <rect x="234" y="179" width="82" height="38" rx="11" fill="#e0e7ff"/>
    {/* Blanket */}
    <path d="M55 220 Q200 200 345 220 L345 265 Q200 250 55 265 Z" fill="#7c3aed" opacity=".22"/>
    <path d="M55 220 Q200 205 345 220" stroke="#7c3aed" strokeWidth="2" strokeDasharray="6 4" opacity=".4"/>
    {/* Person sleeping */}
    <ellipse cx="200" cy="200" rx="55" ry="22" fill="#1e3a8a" opacity=".08"/>
    <circle cx="200" cy="178" r="22" fill="#fde68a"/>
    <ellipse cx="200" cy="198" rx="32" ry="16" fill="#6d28d9" opacity=".7"/>
    {/* Zzz */}
    <text x="240" y="155" fontFamily="Inter,sans-serif" fontSize="18" fontWeight="800" fill="#6d28d9" opacity=".5">z</text>
    <text x="258" y="138" fontFamily="Inter,sans-serif" fontSize="14" fontWeight="800" fill="#6d28d9" opacity=".35">z</text>
    <text x="272" y="125" fontFamily="Inter,sans-serif" fontSize="10" fontWeight="800" fill="#6d28d9" opacity=".25">z</text>
    {/* EKG line */}
    <path d="M30 290 L80 290 L95 265 L110 310 L125 275 L140 290 L370 290" stroke="#6d28d9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".25" fill="none"/>
    {/* Decorative circles */}
    <circle cx="360" cy="200" r="50" fill="#6d28d9" opacity=".04"/>
    <circle cx="40" cy="250" r="35" fill="#7c3aed" opacity=".06"/>
  </svg>
);

const IllustrationCalendar = () => (
  <svg viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width:120,height:100 }}>
    <rect x="8" y="16" width="104" height="76" rx="10" fill="#eff6ff" stroke="#bfdbfe" strokeWidth="1.5"/>
    <rect x="8" y="16" width="104" height="22" rx="10" fill="#7c3aed"/>
    <rect x="8" y="27" width="104" height="11" fill="#7c3aed"/>
    <circle cx="32" cy="12" r="5" fill="#93c5fd"/>
    <circle cx="88" cy="12" r="5" fill="#93c5fd"/>
    {[0,1,2,3,4,5,6].map(i=><text key={i} x={18+i*14} y={48} fontFamily="Inter" fontSize="7" fill="#64748b" fontWeight="500">{["อา","จ","อ","พ","พฤ","ศ","ส"][i]}</text>)}
    {[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30].map((d,i)=>{
      const col=i%7, row=Math.floor(i/7);
      const x=18+col*14, y=60+row*12;
      const isSpecial=[12,13,17,18,22].includes(d);
      return (
        <g key={d}>
          {isSpecial && <circle cx={x+3} cy={y-3} r="6" fill={d===13?"#7c3aed":"#bfdbfe"}/>}
          <text x={x} y={y} fontFamily="Inter" fontSize="7" fill={d===13?"white":isSpecial?"#6d28d9":"#334155"} fontWeight={d===13?"700":"400"}>{d}</text>
        </g>
      );
    })}
  </svg>
);

// ── Login ─────────────────────────────────────────────────────────────────────
function LoginScreen({ onLogin, cloudLogin, hospitals=INIT_HOSPITALS }) {
  const [sel,       setSel]       = useState(null);
  const [tab,       setTab]       = useState("staff");
  const [q,         setQ]         = useState("");
  const [pinInput,  setPinInput]  = useState("");
  const [pinError,  setPinError]  = useState(false);
  const [showPin,   setShowPin]   = useState(false);
  const [busy,      setBusy]      = useState(false);
  const [errMsg,    setErrMsg]    = useState("");
  const doLogin = async (u) => {
    if(!u || busy || pinInput.length<4) return;
    setBusy(true); setErrMsg("");
    const msg = await cloudLogin(u, pinInput);   // null = สำเร็จ
    setBusy(false);
    if(msg===null) { onLogin(u); }
    else { setPinError(true); setErrMsg(msg); setPinInput(""); }
  };

  const staff = INIT_USERS.filter(u=>u.role!=="hospital");
  // Generate hospital users dynamically from current hospitals list
  const hospUsers = hospitals.map(h=>({
    id: h.id,
    name: h.name,
    role: "hospital",
    hospId: h.id,
    cpapOnly: h.cpapOnly,
    short: h.short,
    pin: h.pin||"",
  }));
  const hosps = hospUsers;
  const filteredH = hosps.filter(u=>!q||u.name.toLowerCase().includes(q.toLowerCase()));

  const icon = r => r==="admin"?"ti-shield-check":r==="tech"?"ti-stethoscope":r==="sales"?"ti-shopping-cart":"ti-building-hospital";
  const desc = u => u.role==="admin"?"ดู/เพิ่ม/แก้ไขทุก รพ.":u.role==="tech"?"ดูทุก รพ. + ยืนยันเวร":u.role==="sales"?"จัดการ CPAP Sales":u.cpapOnly?"CPAP Sales เท่านั้น":"Sleep Test + CPAP";
  const roleColor = r => r==="admin"?"#6d28d9":r==="tech"?"#7c3aed":r==="sales"?"#059669":"#0f766e";

  const Card = ({u}) => {
    const on = sel===u.id;
    const col = roleColor(u.role);
    return (
      <div key={u.id} onClick={()=>{ setSel(u.id); setPinInput(""); setPinError(false); }}
        style={{ padding:"11px 14px", borderRadius:12, cursor:"pointer",
          border:`1.5px solid ${on?col:"#e2e8f0"}`, background:on?`${col}0d`:"white",
          display:"flex", alignItems:"center", gap:11, transition:"all .12s",
          boxShadow:on?`0 0 0 3px ${col}20`:"0 1px 2px rgba(0,0,0,.05)" }}>
        <div style={{ width:36, height:36, borderRadius:10, background:on?col:"#f1f5f9", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
          <i className={`ti ${icon(u.role)}`} style={{ fontSize:17, color:on?"white":T.muted }}></i>
        </div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:14, fontWeight:700, color:on?col:T.navy, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{u.name}</div>
          <div style={{ fontSize:13, color:T.faint, display:"flex", alignItems:"center", gap:5 }}>
            {desc(u)}
            {u.cpapOnly && <span style={{ fontSize:11, padding:"1px 6px", borderRadius:6, background:"#ede9fe", color:"#7c3aed", fontWeight:600 }}>CPAP</span>}
          </div>
        </div>
        <div style={{ width:18, height:18, borderRadius:"50%", border:`2px solid ${on?col:"#cbd5e1"}`, background:on?col:"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
          {on && <i className="ti ti-check" style={{ fontSize:12, color:"white" }}></i>}
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight:"100vh", display:"flex", fontFamily:FONT, background:T.bg }}>

      {/* Left hero panel */}
      <div style={{ width:"48%", position:"relative", overflow:"hidden", flexShrink:0, background:"linear-gradient(135deg,#060e2e 0%,#0d1f5c 40%,#0f3182 70%,#1a4fcf 100%)" }}>
        <div style={{ position:"absolute", top:-120, right:-80, width:500, height:500, borderRadius:"50%", background:"radial-gradient(circle,rgba(59,130,246,.22) 0%,transparent 65%)" }}/>
        <div style={{ position:"absolute", bottom:-80, left:-60, width:380, height:380, borderRadius:"50%", background:"radial-gradient(circle,rgba(99,102,241,.18) 0%,transparent 65%)" }}/>
        <div style={{ position:"absolute", inset:0, backgroundImage:"radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px)", backgroundSize:"28px 28px" }}/>
        <div style={{ position:"relative", zIndex:2, padding:"44px 48px", display:"flex", flexDirection:"column", height:"100%" }}>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <div style={{ width:46, height:46, borderRadius:13, background:"rgba(255,255,255,.12)", border:"1px solid rgba(255,255,255,.2)", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <svg width="28" height="28" viewBox="0 0 200 200"><text x="4" y="135" fontFamily="Arial Black" fontWeight="900" fontSize="110" fill="white">3N</text></svg>
            </div>
            <div>
              <div style={{ fontSize:17, fontWeight:800, color:"white" }}>3N Co., Ltd.</div>
              <div style={{ fontSize:12, color:"rgba(255,255,255,.5)" }}>Sleep Healthcare & Respiratory Care</div>
            </div>
          </div>
          <div style={{ flex:1, display:"flex", flexDirection:"column", justifyContent:"center" }}>
            <div style={{ display:"inline-flex", alignItems:"center", gap:7, padding:"6px 14px", borderRadius:20, background:"rgba(59,130,246,.25)", border:"1px solid rgba(99,179,247,.35)", marginBottom:24, width:"fit-content" }}>
              <div style={{ width:7, height:7, borderRadius:"50%", background:"#60a5fa" }}/>
              <span style={{ fontSize:13, fontWeight:700, color:"#93c5fd", letterSpacing:".07em", textTransform:"uppercase" }}>Smart Sleep Care System</span>
            </div>
            <div style={{ fontSize:38, fontWeight:900, color:"white", lineHeight:1.15, letterSpacing:"-0.03em", marginBottom:12 }}>
              Better Sleep.<br/><span style={{ color:"#60a5fa" }}>Better Life.</span>
            </div>
            <div style={{ fontSize:14, color:"rgba(255,255,255,.55)", lineHeight:1.75, marginBottom:32 }}>
              ระบบจัดการผู้ป่วย Sleep Test & CPAP<br/>ครบวงจร ตั้งแต่นัดหมาย → ผลออก → ทดลองเครื่อง
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {["PSG Sleep Test","CPAP / BiPAP","After-Sales Care","ResMed Partner"].map(f=>(
                <span key={f} style={{ fontSize:13, padding:"5px 12px", borderRadius:20, background:"rgba(255,255,255,.08)", color:"rgba(255,255,255,.7)", border:"0.5px solid rgba(255,255,255,.15)" }}>{f}</span>
              ))}
            </div>
          </div>
          <div style={{ marginTop:24 }}>
            <svg viewBox="0 0 400 36" style={{ width:"100%", opacity:.25 }}>
              <path d="M0 18 Q20 6 40 18 Q60 30 80 18 Q100 6 120 18 Q140 30 160 18 Q180 6 200 18 Q220 30 240 18 Q260 6 280 18 Q300 30 320 18 Q340 6 360 18 Q380 30 400 18" stroke="#60a5fa" strokeWidth="2" fill="none"/>
            </svg>
            <div style={{ fontSize:12, color:"rgba(255,255,255,.2)", textAlign:"center", marginTop:8 }}>www.3nthailand.com</div>
          </div>
        </div>
      </div>

      {/* Right login panel */}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minHeight:0, padding:"40px 40px", overflowY:"auto", background:"#f8fafc" }}>
        <div style={{ width:"100%", maxWidth:420, margin:"auto" }}>

          <div style={{ marginBottom:24 }}>
            <div style={{ fontSize:26, fontWeight:800, color:T.navy, letterSpacing:"-0.02em", marginBottom:6 }}>ยินดีต้อนรับ</div>
            <div style={{ fontSize:14, color:T.muted }}>เลือกบทบาทเพื่อเข้าใช้งานระบบ</div>
          </div>

          {/* Tab switcher */}
          <div style={{ display:"flex", background:"#e2e8f0", borderRadius:12, padding:3, marginBottom:16 }}>
            {[["staff","👤 เจ้าหน้าที่ 3N"],["hospital",`🏥 โรงพยาบาล (${hosps.length})`]].map(([id,lb])=>(
              <button key={id} onClick={()=>setTab(id)}
                style={{ flex:1, padding:"9px 8px", fontSize:14, fontWeight:tab===id?700:400, borderRadius:10, border:"none", background:tab===id?"white":"transparent", color:tab===id?T.navy:T.muted, cursor:"pointer", fontFamily:FONT, boxShadow:tab===id?"0 1px 4px rgba(0,0,0,.1)":"none", transition:"all .12s" }}>
                {lb}
              </button>
            ))}
          </div>

          {/* Staff list */}
          {tab==="staff" && (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {staff.map(u=><Card key={u.id} u={u}/>)}
            </div>
          )}

          {/* Hospital list with search */}
          {tab==="hospital" && (
            <>
              <div style={{ position:"relative", marginBottom:10 }}>
                <i className="ti ti-search" style={{ position:"absolute", left:11, top:"50%", transform:"translateY(-50%)", fontSize:14, color:"#94a3b8" }}></i>
                <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาโรงพยาบาล..."
                  style={{ width:"100%", padding:"9px 12px 9px 33px", fontSize:14, border:"1.5px solid #e2e8f0", borderRadius:10, outline:"none", background:"white", color:T.ink, boxSizing:"border-box", fontFamily:FONT }}/>
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:340, overflowY:"auto", paddingRight:2 }}>
                {filteredH.length===0
                  ? <div style={{ textAlign:"center", padding:24, color:T.faint, fontSize:14 }}>ไม่พบโรงพยาบาล</div>
                  : filteredH.map(u=><Card key={u.id} u={u}/>)
                }
              </div>
            </>
          )}

          {/* PIN input — ทั้ง staff และ รพ. */}
          {(() => {
            const selUser = sel ? (INIT_USERS.find(x=>x.id===sel) || hospUsers.find(x=>x.id===sel)) : null;
            const selHosp = selUser?.role==="hospital" ? hospitals.find(h=>h.id===selUser.hospId) : null;
            // staff ใช้ pin จาก INIT_USERS, รพ. ใช้ pin จาก hospitals
            const needPin = !!selUser;
            const pinOwnerName = selUser?.role==="hospital" ? selHosp?.name : selUser?.name;
            return needPin ? (
              <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8 }}>
                <div style={{ fontSize:14, fontWeight:600, color:T.navy, display:"flex", alignItems:"center", gap:6 }}>
                  <i className="ti ti-lock" style={{ fontSize:15, color:"#7c3aed" }}></i>
                  กรอก PIN เพื่อเข้าใช้งาน ({pinOwnerName})
                </div>
                <div style={{ position:"relative" }}>
                  <input
                    type={showPin?"text":"password"}
                    value={pinInput}
                    onChange={e=>{ setPinInput(e.target.value.slice(0,20)); setPinError(false); }}
                    onKeyDown={e=>{ if(e.key==="Enter") doLogin(selUser); }}
                    placeholder="กรอก PIN"
                    maxLength={20}
                    style={{ width:"100%", padding:"12px 42px 12px 14px", fontSize:18, letterSpacing:8, border:`2px solid ${pinError?"#fca5a5":pinInput.length>=4?"#7c3aed":"#e2e8f0"}`, borderRadius:12, outline:"none", fontFamily:"monospace", boxSizing:"border-box", background:pinError?"#fef2f2":"white", color:T.navy, textAlign:"center" }}
                  />
                  <button onClick={()=>setShowPin(v=>!v)}
                    style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:T.muted, fontSize:17 }}>
                    <i className={`ti ${showPin?"ti-eye-off":"ti-eye"}`}></i>
                  </button>
                </div>
                {pinError && (
                  <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:14, color:"#dc2626", padding:"8px 12px", background:"#fef2f2", borderRadius:8, border:"0.5px solid #fecaca" }}>
                    <i className="ti ti-alert-triangle" style={{ fontSize:14 }}></i>
                    {errMsg || "PIN ไม่ถูกต้อง กรุณาลองใหม่"}
                  </div>
                )}
              </div>
            ) : null;
          })()}

          {/* Login button */}
          <button onClick={()=>{
              if(!sel) return;
              const u = INIT_USERS.find(x=>x.id===sel) || hospUsers.find(x=>x.id===sel);
              doLogin(u);
            }}
            disabled={!sel||busy}
            style={{ marginTop:14, width:"100%", padding:"15px", fontSize:16, fontWeight:700, borderRadius:13, background:sel?"#6d28d9":"#e2e8f0", color:sel?"white":"#94a3b8", border:"none", cursor:sel?"pointer":"not-allowed", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:8, boxShadow:sel?"0 4px 18px rgba(29,78,216,.3)":"none", transition:"all .15s" }}>
            <i className="ti ti-login" style={{ fontSize:17 }}></i>
            {busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
          </button>

          <div style={{ marginTop:20, display:"flex", alignItems:"center", justifyContent:"center", gap:16 }}>
            {[["ti-shield-check","ปลอดภัย"],["ti-lock","ข้อมูลลับ"],["ti-building-hospital",`${INIT_USERS.filter(u=>u.role==="hospital").length} โรงพยาบาล`]].map(([ic,lb])=>(
              <div key={lb} style={{ display:"flex", alignItems:"center", gap:4, fontSize:13, color:T.faint }}>
                <i className={`ti ${ic}`} style={{ fontSize:14, color:"#059669" }}></i>{lb}
              </div>
            ))}
          </div>
          <div style={{ textAlign:"center", marginTop:12, fontSize:12, color:"#cbd5e1" }}>3N Co., Ltd. · www.3nthailand.com</div>
        </div>
      </div>
    </div>
  );
}


// ── Monthly Summary View — MAIN VIEW ─────────────────────────────────────────
const BLOCK_PRESETS = [
  "วันหยุดนักขัตฤกษ์",
  "รพ. ขอปิดห้อง",
  "อุปกรณ์ชำรุด / ซ่อมบำรุง",
  "เจ้าหน้าที่ไม่พร้อม",
  "งดให้บริการชั่วคราว",
  "อื่นๆ",
];

function BlockDayBtn({ dateKey, onBlock }) {
  const [open, setOpen]   = useState(false);
  const [sel,  setSel]    = useState("");
  const [custom, setCustom] = useState("");

  if(!open) return (
    <button onClick={e=>{e.stopPropagation();setOpen(true);}} style={{ flexShrink:0,width:26,height:26,border:"0.5px solid #ddd6fe",borderRadius:7,background:"#f5f3ff",color:"#7c3aed",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14 }} title="งดให้บริการวันนี้">
      <i className="ti ti-ban"></i>
    </button>
  );

  const confirm = () => {
    const r = sel==="อื่นๆ" ? custom : sel;
    if(!r.trim()) return;
    onBlock(r.trim()); setOpen(false); setSel(""); setCustom("");
  };

  return (
    <div onClick={e=>e.stopPropagation()} style={{ position:"relative",flexShrink:0 }}>
      <button onClick={()=>setOpen(false)} style={{ width:26,height:26,border:"0.5px solid #a78bfa",borderRadius:7,background:"#ede9fe",color:"#7c3aed",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14 }}>
        <i className="ti ti-ban"></i>
      </button>
      <div style={{ position:"absolute",right:0,top:30,zIndex:50,width:260,background:"#fff",border:"0.5px solid #ddd6fe",borderRadius:14,boxShadow:"0 8px 24px rgba(0,0,0,0.12)",padding:14,display:"flex",flexDirection:"column",gap:9 }}>
        <div style={{ fontSize:14,fontWeight:700,color:"#5b21b6",...R,gap:6 }}><i className="ti ti-ban" style={{ fontSize:15 }}></i>งดให้บริการวันนี้</div>
        <div style={{ display:"flex",flexWrap:"wrap",gap:5 }}>
          {BLOCK_PRESETS.map(p=>(
            <div key={p} onClick={()=>setSel(p)} style={{ padding:"4px 10px",fontSize:13,borderRadius:20,cursor:"pointer",border:sel===p?"1.5px solid #7c3aed":"0.5px solid #ddd6fe",background:sel===p?"#ede9fe":"#f5f3ff",color:sel===p?"#5b21b6":"#7c3aed",fontWeight:sel===p?600:400 }}>{p}</div>
          ))}
        </div>
        {sel==="อื่นๆ" && <input value={custom} onChange={e=>setCustom(e.target.value)} placeholder="ระบุเหตุผล..." style={{ padding:"7px 11px",fontSize:14,border:"0.5px solid #ddd6fe",borderRadius:9,outline:"none",color:"#1e293b" }} />}
        <div style={{ ...R,gap:7 }}>
          <button onClick={confirm} disabled={!sel||(sel==="อื่นๆ"&&!custom.trim())} style={{ padding:"6px 14px",fontSize:14,borderRadius:8,background:sel&&(sel!=="อื่นๆ"||custom.trim())?"#7c3aed":"#e5e7eb",color:sel&&(sel!=="อื่นๆ"||custom.trim())?"#fff":"#9ca3af",border:"none",cursor:"pointer",fontWeight:600,...R,gap:5 }}>
            <i className="ti ti-check" style={{ fontSize:14 }}></i> ยืนยัน
          </button>
          <button onClick={()=>setOpen(false)} style={{ padding:"6px 12px",fontSize:14,borderRadius:8,background:"transparent",border:"0.5px solid #ddd6fe",color:"#7c3aed",cursor:"pointer" }}>ยกเลิก</button>
        </div>
      </div>
    </div>
  );
}

function MonthlySummary({ user, appointments, setAppointments, hospitals, techs, assignments, setAssignments, checkins, setCheckins, dayBlocks, setDayBlocks, companyHolidays=[], setCompanyHolidays, salesList=[] }) {
  const isAdmin = user?.role==="admin";
  const today = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [movingAppt, setMovingAppt] = useState(null);
  const [filterHosp,   setFilterHosp]   = useState("all");
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [lastImportIds,  setLastImportIds]  = useState([]);

  const toggleHoliday = (dateKey) => {
    setCompanyHolidays(prev => prev.includes(dateKey) ? prev.filter(d=>d!==dateKey) : [...prev, dateKey]);
  };

  const prev = () => month===0 ? (setMonth(11),setYear(y=>y-1)) : setMonth(m=>m-1);
  const next = () => month===11? (setMonth(0), setYear(y=>y+1)) : setMonth(m=>m+1);

  // CPAP-only รพ. ไม่แสดงใน Sleep Test schedule
  const cpapOnlyIds = new Set(hospitals.filter(h=>h.cpapOnly).map(h=>h.id));
  const visible = appointments.filter(a =>
    !cpapOnlyIds.has(a.hospId) &&   // ไม่แสดง CPAP-only
    (user.role==="hospital" ? a.hospId===user.hospId : true)
  );
  const daysInMon = new Date(year, month+1, 0).getDate();

  // build day array
  const days = Array.from({ length:daysInMon }, (_,i) => {
    const d   = i+1;
    const key = mkds(year,month,d);
    const appts = visible.filter(a => a.date===key && (filterHosp==="all" || a.hospId===filterHosp));
    const allAppts = visible.filter(a => a.date===key); // for capacity check (ไม่ filter รพ.)
    const assigned = assignIds(assignments[key] || []);
    const checked  = checkins[key]    || [];
    const dow = new Date(year,month,d).getDay();
    const isSun = dow===0;
    const isToday = d===today.getDate() && month===today.getMonth() && year===today.getFullYear();
    const isPast = new Date(year,month,d) < new Date(new Date().toDateString());
    // activeAppts ใช้ appts (filtered by รพ.) เพื่อให้ counter/progress ถูกต้องตาม filter
    const activeAppts = appts.filter(a=>a.status!=="cancelled");
    const cap = activeAppts.length>0 ? activeAppts.reduce((mx,a) => { const h=hospitals.find(x=>x.id===a.hospId); return Math.max(mx, h?.cap||2); }, 0) : (allAppts[0] ? (hospitals.find(x=>x.id===allAppts[0].hospId)?.cap||2) : 2);
    const full = activeAppts.length >= cap;
    const block = dayBlocks[key] || null;
    return { d, key, appts, allAppts, activeAppts, assigned, checked, isSun, isToday, isPast, full, cap, block };
  });

  const moveAppt = (apptId, newDate) => {
    setAppointments(prev => prev.map(a => a.id===apptId ? { ...a, date:newDate } : a));
    setMovingAppt(null);
  };

  const toggleAssign = (key,techId,hospId=null) => {
    setAssignments(prev => {
      const cur = prev[key]||[];
      const ids = assignIds(cur);
      if(ids.includes(techId)) {
        // ลบออก
        return { ...prev,[key]:cur.filter(e=>assignEntry(e).id!==techId) };
      } else {
        // เพิ่มใหม่ พร้อม hospId
        return { ...prev,[key]:[...cur,{id:techId,hospId}] };
      }
    });
  };
  const toggleCheckin = (key,techId) => {
    setCheckins(prev => { const cur=prev[key]||[]; return { ...prev,[key]:assignIds(cur).includes(techId)?cur.filter(x=>x!==techId):[...cur,techId] }; });
  };

  // monthly stats
  const monthAppts  = visible.filter(a=>a.date.startsWith(`${year}-${String(month+1).padStart(2,"0")}`) && a.status!=="cancelled");
  const monthCancelled = visible.filter(a=>a.date.startsWith(`${year}-${String(month+1).padStart(2,"0")}`) && a.status==="cancelled").length;
  const totalShifts = Object.entries(assignments).filter(([k])=>k.startsWith(`${year}-${String(month+1).padStart(2,"0")}`)).reduce((s,[,v])=>s+v.length,0);
  const totalOk     = Object.entries(checkins).filter(([k])=>k.startsWith(`${year}-${String(month+1).padStart(2,"0")}`)).reduce((s,[,v])=>s+v.length,0);

  // ── Excel download template ──
  const downloadTemplate = () => {
    const hosp = hospitals.find(h=>h.id===user.hospId);
    // Template ตรงกับระบบ 3N Sleep Care
    const headers = [
      "HN",
      "ชื่อ-นามสกุล",
      "เบอร์โทร (10 หลัก)",
      "วันนัดหมาย (DD/MM/YYYY พ.ศ.)",
      "ประเภทการตรวจ",
      "สิทธิ์การรักษา",
      "โรคประจำตัว",
      "ยานอนหลับ"
    ];
    const guide = [
      "--- คำอธิบาย ---",
      "นำหน้าด้วยคำนำหน้า เช่น นาย/น.ส./นาง",
      "ตัวเลขล้วน ไม่ต้องมีขีด",
      "เช่น 01/09/2569",
      "full_night | split_night | titration",
      "ประกันสังคม | เงินสด | ข้าราชการ | ประกันสุขภาพ | รัฐวิสาหกิจ",
      "ระบุโรค เช่น DM, HT (ถ้าไม่มีเว้นว่าง)",
      "ใช่ หรือ ไม่ใช่"
    ];
    const blank = ["","","","","","","",""];
    const ex1 = ["8-69-007793","น.ส. สิรินพร พานธงรักษ์","0832762592","31/08/2569","full_night","ประกันสังคม","DM, HT","ใช่"];
    const ex2 = ["8-63-037244","น.ส. สุวิมล นุกูลวุฒิโอภาส","0826143526","22/08/2569","full_night","ประกันสังคม","","ไม่ใช่"];
    const ex3 = ["8-67-013873","นาย วรัญชิต อริยพา","0824466842","05/09/2569","full_night","เงินสด","Obesity","ใช่"];
    const ex4 = ["8-62-031312","นาย กิจธณพงษ์ โพธิ์งาม","0945069575","08/09/2569","full_night","ข้าราชการ","DM","ไม่ใช่"];
    const csvContent = [headers, guide, blank, ex1, ex2, ex3, ex4].map(r=>r.join(",")).join("\n");
    const bom = "﻿"; // UTF-8 BOM สำหรับ Excel ภาษาไทย
    const blob = new Blob([bom+csvContent], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `3N_template_นัดหมาย_${hosp?.short||"รพ"}_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  // ── Excel import ──
  const importExcel = (file) => {
    const isXlsx = /\.xlsx?$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let rows = [];
        if(isXlsx) {
          const XLSX = window._XLSX || window.XLSX;
          if(!XLSX) { alert("กำลังโหลด SheetJS กรุณารอสักครู่แล้วลองใหม่"); return; }
          const wb = XLSX.read(new Uint8Array(e.target.result), {type:"array", cellDates:true, raw:false});
          const ws = wb.Sheets[wb.SheetNames[0]];
          // format วันที่เป็น DD/MM/YYYY (พ.ศ.) เพื่อ parse ได้ถูกต้อง
          const dateEncoder = (v) => {
            if(v instanceof Date) {
              let yr = v.getFullYear();
              // Excel เก็บปี ค.ศ. แต่ไฟล์ รพ. อาจเป็น พ.ศ. → SheetJS อ่าน serial เป็น ค.ศ. เสมอ
              // ปี ค.ศ. 2026 = พ.ศ. 2569 → ถ้า yr < 2400 คือ ค.ศ. แล้ว
              const m = String(v.getMonth()+1).padStart(2,"0");
              const d = String(v.getDate()).padStart(2,"0");
              return `${d}/${m}/${yr}`;
            }
            return v;
          };
          rows = XLSX.utils.sheet_to_json(ws, {header:1, defval:"", raw:false})
            .map(row => row.map(cell => cell instanceof Date ? dateEncoder(cell) : cell));
        } else {
          // CSV — decode UTF-8 with BOM support
          const arr = new Uint8Array(e.target.result);
          const text = new TextDecoder("utf-8").decode(arr).replace(/^﻿/,"");
          rows = text.split(/\r?\n/)
            .filter(l=>l.trim())
            .map(line=>line.split(",").map(c=>c.trim().replace(/^"|"$/g,"")));
        }
        // ตรวจ header row เพื่อ detect format อัตโนมัติ
        const headerRow = rows[0] ? rows[0].map(c=>String(c||"").trim()) : [];
        const isHospFileFormat = headerRow.some(h=>["ลำดับ","รายชื่อ-นามสกุล","วันที่นัดหมาย","วันที่ส่งชื่อ"].includes(h));

        // กรองเอาเฉพาะ data rows
        const dataRows = rows.slice(1).filter(r=>{
          if(!r || r.every(c=>!String(c||"").trim())) return false;
          const col0 = String(r[0]||"").trim();
          if(isHospFileFormat) {
            // format รพ.: ต้องมี ลำดับ (ตัวเลข) ใน col0
            return /^\d+$/.test(col0);
          }
          // template: ข้าม header/note rows
          return col0 && !col0.startsWith("---") && !col0.startsWith("*(") && col0.toLowerCase()!=="hn";
        });
        const newAppts = [];
        dataRows.forEach((cols, i) => {
          let hn, name, phone, dateStr, testType, payType, diagnosis;
          if(isHospFileFormat) {
            // format รพ. BPK8: ลำดับ(0),วันส่ง(1),HN(2),ชื่อ(3),สิทธิ์(4),เบอร์(5),วันนัด(6),ยานอนหลับ(7)
            hn        = String(cols[2]||"").trim();
            name      = String(cols[3]||"").trim();
            phone     = String(cols[5]||"").trim();
            dateStr   = String(cols[6]||"").trim();
            testType  = "full_night";
            payType   = String(cols[4]||"").trim();
            diagnosis = ""; // ไม่มีในไฟล์รพ.
          } else {
            // template: HN,ชื่อ,เบอร์,วันนัด,ประเภท,สิทธิ์,โรค,ยานอนหลับ
            [hn, name, phone, dateStr, testType, payType, diagnosis] = cols.map(c=>String(c||"").trim());
          }
          if(!hn && !name) return;

          // แปลงสิทธิ์ภาษาไทย → code
          const payMap = {
            "ประกันสังคม":"social_security","ประกันสุขภาพ":"health_insurance",
            "ข้าราชการ":"civil_servant","กรม":"civil_servant","ราชการ":"civil_servant",
            "เงินสด":"self_pay","cash":"self_pay","self_pay":"self_pay",
            "รัฐวิสาหกิจ":"state_enterprise","บริษัท":"direct_billing",
            "social_security":"social_security","civil_servant":"civil_servant",
            "health_insurance":"health_insurance","state_enterprise":"state_enterprise",
          };
          const payCode = payMap[payType] || payMap[Object.keys(payMap).find(k=>payType?.includes(k))] || "social_security";

          // parse date — รองรับ string "d/m/yyyy" และ datetime object ที่ SheetJS แปลงมา
          let date = "";
          const parseDateStr = (s) => {
            if(!s) return "";
            s = String(s).trim();
            // SheetJS datetime: ISO string "2026-08-03T00:00:00.000Z"
            if(s.includes("T") || s.match(/^\d{4}-\d{2}-\d{2}/)) {
              const dt = new Date(s);
              if(!isNaN(dt)) {
                let yr = dt.getUTCFullYear();
                if(yr > 2400) yr -= 543; // ถ้า SheetJS ส่ง พ.ศ. มา
                return `${yr}-${String(dt.getUTCMonth()+1).padStart(2,"0")}-${String(dt.getUTCDate()).padStart(2,"0")}`;
              }
            }
            // string d/m/yyyy หรือ d/m/yy (รองรับทั้ง พ.ศ. และ ค.ศ.)
            const dm = s.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
            if(dm) {
              let d=parseInt(dm[1]), mo=parseInt(dm[2]), yr=parseInt(dm[3]);
              if(yr<100) yr += (yr>=43?2500:2600);
              if(yr>2400) yr-=543; // พ.ศ. → ค.ศ.
              // ถ้าเป็นปี ค.ศ. 2025-2030 → ใช้ได้เลย
              if(yr>=2024&&yr<=2100) return `${yr}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            }
            return "";
          };
          date = parseDateStr(dateStr);

          const phoneClean = phone?.replace(/\D/g,"") || "";
          const validTypes = ["full_night","split_night","titration","home_sleep_test"];
          // อ่าน sleepMed — รพ. format: col[7], template: col[7]
          const sleepMedRaw = String(cols[7]||"").trim().toLowerCase();
          const sleepMed = ["ใช่","yes","true","1"].includes(sleepMedRaw) ? true
                         : ["ไม่ใช่","no","false","0"].includes(sleepMedRaw) ? false
                         : null; // ไม่ระบุ
          newAppts.push({
            id: `xl_${Date.now()}_${i}_${Math.random().toString(36).slice(2,6)}`,
            hn: hn||"—",
            name: name||"ไม่ระบุ",
            phone: phoneClean,
            phoneError: phoneClean.length!==10 ? `เบอร์ไม่ครบ 10 หลัก` : "",
            date: date || new Date().toISOString().split("T")[0],
            hospId: user.hospId,
            status: "active",
            apptType: "sleep_test",
            sleepTestType: validTypes.includes(testType) ? testType : "full_night",
            paymentType: payCode,
            journeyStatus: "scheduled",
            sleepMed: sleepMed,
            note: diagnosis ? `โรคประจำตัว: ${diagnosis}` : "",
            diagnosis: diagnosis||"",
            cancelReason:"", cancelledAt:null,
          });
        });
        if(newAppts.length > 0) {
          // ตรวจ capacity ของแต่ละวัน
          const overCap = [];
          const dateGroups = {};
          newAppts.forEach(a=>{ dateGroups[a.date] = (dateGroups[a.date]||0)+1; });
          Object.entries(dateGroups).forEach(([date, count])=>{
            const existCount = appointments.filter(a=>a.date===date && a.status!=="cancelled" && a.hospId===user.hospId).length;
            const hosp = hospitals.find(h=>h.id===user.hospId);
            const cap = hosp?.cap || 2;
            if(existCount + count > cap) {
              overCap.push({ date, existing:existCount, adding:count, cap });
            }
          });
          if(overCap.length > 0) {
            const msg = overCap.map(o=>{
              const [yr,mo,d] = o.date.split("-");
              return `• ${d}/${mo}/${parseInt(yr)+543}: มีแล้ว ${o.existing} ราย + นำเข้า ${o.adding} ราย = ${o.existing+o.adding} ราย (cap ${o.cap})`;
            }).join("\n");
            const proceed = window.confirm(
              `⚠️ วันต่อไปนี้จะเกิน capacity:\n\n${msg}\n\nต้องการนำเข้าต่อหรือไม่?`
            );
            if(!proceed) return;
          }
          setAppointments(prev=>[...prev,...newAppts]);
          setLastImportIds(newAppts.map(a=>a.id));
          const overMsg = overCap.length > 0 ? `\n⚠️ ${overCap.length} วันเกิน capacity` : "";
          alert(`✅ นำเข้าสำเร็จ ${newAppts.length} รายการ${overMsg}\n\nกด "ลบที่นำเข้าล่าสุด" เพื่อยกเลิกได้`);
          setShowExcelImport(false);
        } else {
          alert("❌ ไม่พบข้อมูลในไฟล์ กรุณาตรวจสอบ format");
        }
      } catch(err) {
        alert("❌ เกิดข้อผิดพลาด: " + err.message);
      }
    };
    if(isXlsx) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  };

  return (
    <div style={{ display:"flex",height:"100%",overflow:"hidden" }}>
    {showExcelImport && (
      <div onClick={e=>{if(e.target===e.currentTarget)setShowExcelImport(false);}}
        style={{position:"fixed",inset:0,zIndex:9999,background:"rgba(5,15,50,0.7)",backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16,fontFamily:FONT}}>
        <div style={{width:"100%",maxWidth:500,background:"white",borderRadius:18,overflow:"hidden",boxShadow:"0 30px 80px rgba(0,0,0,.4)"}}>
          <div style={{padding:"16px 20px",background:"linear-gradient(135deg,#065f46,#059669)",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div style={{fontSize:16,fontWeight:800,color:"white",display:"flex",alignItems:"center",gap:8}}>
              <i className="ti ti-table-import" style={{fontSize:17}}></i>
              นำเข้านัดหมายจาก Excel / CSV
            </div>
            <button onClick={()=>setShowExcelImport(false)} style={{width:28,height:28,borderRadius:8,background:"rgba(255,255,255,.2)",border:"none",color:"white",cursor:"pointer",fontSize:17,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
          </div>
          <div style={{padding:"20px 22px",display:"flex",flexDirection:"column",gap:14}}>
            {/* Step 1 */}
            <div style={{padding:"14px 16px",background:"#eff6ff",borderRadius:12,border:"1px solid #bfdbfe"}}>
              <div style={{fontSize:14,fontWeight:700,color:"#6d28d9",marginBottom:8,display:"flex",alignItems:"center",gap:6}}>
                <span style={{width:22,height:22,borderRadius:6,background:"#6d28d9",color:"white",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800}}>1</span>
                ดาวน์โหลด Template
              </div>
              <div style={{fontSize:14,color:"#374151",marginBottom:10,lineHeight:1.6}}>
                ดาวน์โหลดไฟล์ Template (.csv) แล้วกรอกข้อมูลผู้ป่วยใน Excel หรือ Google Sheets
                <br/>คอลัมน์: HN · ชื่อ · เบอร์ · วันนัด · ประเภท · สิทธิ์ · โรคประจำตัว
              </div>
              <button onClick={downloadTemplate}
                style={{display:"flex",alignItems:"center",gap:6,padding:"8px 16px",fontSize:14,fontWeight:700,borderRadius:9,border:"1.5px solid #3b82f6",background:"white",color:"#6d28d9",cursor:"pointer",fontFamily:FONT}}>
                <i className="ti ti-download" style={{fontSize:14}}></i>
                ดาวน์โหลด Template.csv
              </button>
            </div>
            {/* Step 2 */}
            <div style={{padding:"14px 16px",background:"#f0fdf4",borderRadius:12,border:"1px solid #86efac"}}>
              <div style={{fontSize:14,fontWeight:700,color:"#166534",marginBottom:8,display:"flex",alignItems:"center",gap:6}}>
                <span style={{width:22,height:22,borderRadius:6,background:"#059669",color:"white",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800}}>2</span>
                Upload ไฟล์ที่กรอกแล้ว
              </div>
              <div style={{fontSize:14,color:"#374151",marginBottom:10}}>
                Save เป็น .csv แล้ว upload กลับเข้าระบบ
              </div>
              <label style={{display:"flex",alignItems:"center",gap:6,padding:"8px 16px",fontSize:14,fontWeight:700,borderRadius:9,border:"1.5px solid #22c55e",background:"white",color:"#166534",cursor:"pointer",fontFamily:FONT,width:"fit-content"}}>
                <i className="ti ti-upload" style={{fontSize:14}}></i>
                เลือกไฟล์ Excel / CSV
                <input type="file" accept=".csv,.xlsx,.xls" onChange={e=>{if(e.target.files[0]) importExcel(e.target.files[0]);}} style={{display:"none"}}/>
              </label>
            </div>
            {/* Format hint */}
            <div style={{padding:"10px 14px",background:"#fef9c3",borderRadius:10,border:"0.5px solid #fde047",fontSize:13,color:"#854d0e",lineHeight:1.7}}>
              <i className="ti ti-info-circle" style={{marginRight:6}}></i>
              <strong>รองรับไฟล์:</strong> .xlsx, .xls (Excel) และ .csv<br/>
              <strong>วันที่:</strong> DD/MM/YYYY (พ.ศ.) เช่น 31/08/2569<br/>
              <strong>ประเภทตรวจ:</strong> full_night / split_night / titration<br/>
              <strong>สิทธิ์:</strong> ประกันสังคม / เงินสด / ข้าราชการ / ประกันสุขภาพ / รัฐวิสาหกิจ<br/>
              <strong>หมายเหตุ:</strong> รองรับทั้ง format นี้ และ format Excel ของ รพ. โดยตรง
            </div>
          </div>
        </div>
      </div>
    )}

      {/* LEFT: day list */}
      <div style={{ flex:1,...FL,overflow:"hidden" }}>
        {/* Topbar */}
        <div style={{ borderBottom:`1px solid ${T.line}`,background:T.card,flexShrink:0 }}>
          {/* Row 1: เดือน + ปุ่มเลื่อน */}
          <div style={{ padding:"12px 18px 8px",...R,justifyContent:"space-between" }}>
            <div style={{ fontSize:22,fontWeight:800,color:T.navy,letterSpacing:"-0.02em" }}>
              {TMF[month]} <span style={{ color:T.faint,fontWeight:400,fontSize:18 }}>{year+543}</span>
            </div>
            <div style={{ ...R,gap:6 }}>
              {/* ปุ่ม Excel Import/Export — เฉพาะ hospital */}
              {user.role==="hospital" && (<>
                <button onClick={()=>setShowExcelImport(true)}
                  style={{ display:"flex",alignItems:"center",gap:6,padding:"7px 14px",fontSize:14,fontWeight:700,borderRadius:9,border:"1.5px solid #86efac",background:"#f0fdf4",color:"#166534",cursor:"pointer",fontFamily:FONT }}>
                  <i className="ti ti-table-import" style={{fontSize:15}}></i>
                  นำเข้า Excel
                </button>
                {lastImportIds.length>0 && (
                  <button onClick={()=>{
                    if(window.confirm(`ลบรายการที่นำเข้าล่าสุด ${lastImportIds.length} รายการ?`)){
                      setAppointments(prev=>prev.filter(a=>!lastImportIds.includes(a.id)));
                      setLastImportIds([]);
                    }
                  }}
                    style={{ display:"flex",alignItems:"center",gap:6,padding:"7px 14px",fontSize:14,fontWeight:700,borderRadius:9,border:"1.5px solid #fca5a5",background:"#fef2f2",color:"#dc2626",cursor:"pointer",fontFamily:FONT }}>
                    <i className="ti ti-trash" style={{fontSize:15}}></i>
                    ลบที่นำเข้าล่าสุด ({lastImportIds.length})
                  </button>
                )}
              </>)}
              <button onClick={prev} style={{ width:34,height:34,border:`1px solid ${T.line}`,borderRadius:9,background:T.surf,color:T.muted,cursor:"pointer",fontSize:17,...R,justifyContent:"center" }}>‹</button>
              <button onClick={next} style={{ width:34,height:34,border:`1px solid ${T.line}`,borderRadius:9,background:T.surf,color:T.muted,cursor:"pointer",fontSize:17,...R,justifyContent:"center" }}>›</button>
            </div>
          </div>
          {/* Row 2: Hospital filter — แถวแยก คลิกได้แน่นอน */}
          <div style={{ padding:"0 18px 10px",display:"flex",flexWrap:"wrap",gap:6 }}>
            {(user.role!=="hospital"
              ? [{id:"all",short:"ทั้งหมด"},...hospitals.filter(h=>!h.cpapOnly)]
              : hospitals.filter(h=>h.id===user.hospId)
            ).map(h=>{
              const on = filterHosp===h.id;
              const c  = h.id!=="all" ? hc(h.id,hospitals) : null;
              return (
                <button key={h.id}
                  onClick={()=>setFilterHosp(on && h.id!=="all" ? "all" : h.id)}
                  style={{ padding:"5px 13px",fontSize:14,borderRadius:20,cursor:"pointer",fontFamily:FONT,
                    fontWeight:on?700:400,
                    border:on?`2px solid ${c?c.dot:T.blue}`:`1px solid ${T.line}`,
                    background:on?(c?c.bg:T.blueL):T.card,
                    color:on?(c?c.text:T.blue):T.muted,
                    transition:"all .15s" }}>
                  {h.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Moving banner */}
        {movingAppt && (
          <div style={{ padding:"10px 18px",background:"#fefce8",borderBottom:`1px solid #fde047`,...R,gap:10,flexShrink:0 }}>
            <i className="ti ti-arrows-move" style={{ fontSize:17,color:"#854d0e" }}></i>
            <div style={{ flex:1,fontSize:14,color:"#854d0e",fontWeight:500 }}>
              กำลังย้าย: <strong>{movingAppt.name}</strong> — กดวันที่ต้องการด้านล่าง
            </div>
            <button onClick={()=>setMovingAppt(null)} style={{ fontSize:13,padding:"4px 10px",borderRadius:8,border:"0.5px solid #fde047",background:"#fff",color:"#854d0e",cursor:"pointer" }}>ยกเลิก</button>
          </div>
        )}

        {/* Day list */}
        <div style={{ flex:1,overflowY:"auto",minHeight:0,padding:"12px 16px",...FL,gap:6 }}>
          {days.map(({ d,key,appts,allAppts,activeAppts,assigned,checked,isSun,isToday,isPast,full,cap,block }, di) => {
            // ซ่อนวันว่างเมื่อ filter เป็น รพ. ใดรพ. หนึ่ง (ไม่ใช่ "ทั้งหมด")
            if(filterHosp!=="all" && appts.length===0 && !assigned.length) return null;
            const dow = new Date(year,month,d).getDay();
            const dayLabel = DAYS[dow];
            const isClickable = movingAppt && !isPast;
            const isHoliday = companyHolidays.includes(key);
            // สีสลับวัน: คู่=ขาว, คี่=ฟ้าอ่อนมาก
            const altBg = di%2===0 ? "#ffffff" : "#dbeafe"; // ขาวสลับฟ้าชัด

            return (
              <div key={key}
                onClick={isClickable ? ()=>moveAppt(movingAppt.id, key) : undefined}
                style={{
                  background: isHoliday?"#fff7ed": block?"#f5f3ff": isClickable?(full?"#fef2f2":T.blueL):altBg,
                  border: isHoliday?`1.5px solid #fed7aa`: block?`1.5px solid #a78bfa`: isToday?`2px solid ${T.blue}`: isClickable?`1.5px dashed ${full?"#ef4444":T.blue}`: di%2===0 ? "0.5px solid #e2e8f0" : "0.5px solid #bfdbfe",
                  borderRadius:12, padding:"12px 14px",
                  cursor:isClickable?"pointer":"default",
                  
                  transition:"all .1s",
                  boxShadow: isToday?"0 0 0 2px #3b82f620":di%2===1?"inset 3px 0 0 #3b82f6":"none"
                }}>

                {/* Row header */}
                <div style={{ ...R,gap:12,marginBottom: (appts.length>0||block||isHoliday)?10:0 }}>
                  <div style={{ width:52,flexShrink:0,textAlign:"center" }}>
                    <div style={{ fontSize:26,fontWeight:800,color:isHoliday?"#c2410c":block?"#7c3aed":isToday?T.blue:isSun?"#ef4444":T.navy,lineHeight:1 }}>{d}</div>
                    <div style={{ fontSize:13,color:isHoliday?"#c2410c":block?"#7c3aed":isToday?T.blue:isSun?"#ef4444":T.faint,textTransform:"uppercase",fontWeight:600,letterSpacing:".04em",marginTop:2 }}>{dayLabel}</div>
                  </div>

                  {/* Company holiday banner */}
                  {isHoliday && !block && (
                    <div style={{ flex:1,...R,gap:8 }}>
                      <span style={{ fontSize:12,padding:"3px 10px",borderRadius:20,background:"#fed7aa",color:"#92400e",fontWeight:600,...R,gap:5 }}>
                        <i className="ti ti-beach" style={{ fontSize:13 }}></i> บริษัทหยุด
                      </span>
                      <span style={{ fontSize:13,color:"#c2410c",flex:1 }}>ไม่มี Sleep Tech ปฏิบัติงาน</span>
                      {isAdmin && <button onClick={e=>{e.stopPropagation();toggleHoliday(key);}} style={{ fontSize:12,padding:"2px 9px",borderRadius:7,border:"0.5px solid #fed7aa",background:"#fff",color:"#c2410c",cursor:"pointer" }}>ยกเลิก</button>}
                    </div>
                  )}

                  {block ? (
                    <div style={{ flex:1,...R,gap:8 }}>
                      <span style={{ fontSize:12,padding:"3px 10px",borderRadius:20,background:"#ede9fe",color:"#5b21b6",fontWeight:600,...R,gap:5 }}>
                        <i className="ti ti-ban" style={{ fontSize:13 }}></i> งดให้บริการ
                      </span>
                      <span style={{ fontSize:13,color:"#7c3aed",flex:1 }}>{block.reason}</span>
                      {isAdmin && <button onClick={e=>{e.stopPropagation();setDayBlocks(p=>{const n={...p};delete n[key];return n;});}} style={{ fontSize:12,padding:"2px 9px",borderRadius:7,border:"0.5px solid #ddd6fe",background:"#fff",color:"#7c3aed",cursor:"pointer" }}>ยกเลิก</button>}
                    </div>
                  ) : (
                    <>
                      <div style={{ flex:1 }}>
                        <div style={{ ...R,justifyContent:"space-between",marginBottom:4 }}>
                          <span style={{ fontSize:14,color:T.muted,fontWeight:500 }}>
                            {activeAppts.length} / {cap} คน
                            {allAppts.length > activeAppts.length && <span style={{ color:"#ef4444",marginLeft:6,fontSize:13 }}>({allAppts.length-activeAppts.length} ยกเลิก)</span>}
                          </span>
                          {full && <span style={{ fontSize:12,padding:"2px 7px",borderRadius:10,background:"#fef2f2",color:"#991b1b",fontWeight:700,display:"flex",alignItems:"center",gap:3 }}>
                            <i className="ti ti-alert-triangle" style={{fontSize:12}}></i>เต็ม {activeAppts.length}/{cap} คน
                          </span>}
                          {!full && activeAppts.length>0 && cap>0 && (
                            <span style={{ fontSize:12,padding:"2px 7px",borderRadius:10,background:"#f0fdf4",color:"#166534",fontWeight:500 }}>
                              {activeAppts.length}/{cap} คน
                            </span>
                          )}
                          {!full && activeAppts.length===0 && !isPast && <span style={{ fontSize:12,color:T.faint }}>ว่าง</span>}
                        </div>
                        <div style={{ height:5,borderRadius:10,background:"#e2e8f0",overflow:"hidden" }}>
                          <div style={{ width:`${Math.min(activeAppts.length/cap*100,100)}%`,height:"100%",borderRadius:10,background:full?"#ef4444":activeAppts.length>0?T.blue:"transparent",transition:"width .3s" }}></div>
                        </div>
                      </div>
                      {assigned.length>0 && (
                        <div style={{ ...R,gap:3,flexShrink:0 }}>
                          {assigned.slice(0,4).map(id=>{ const t=techs.find(x=>x.id===id); if(!t) return null; const ok=checked.includes(id); const ci=techs.findIndex(x=>x.id===id); const c=TPOOL[ci%TPOOL.length]; return (
                            <div key={id} style={{ width:22,height:22,borderRadius:"50%",background:ok?"#dcfce7":c.bg,border:`1.5px solid ${ok?"#86efac":c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:ok?"#166534":c.text }} title={t.name}>{tinit(t.name)}</div>
                          );})}
                        </div>
                      )}
                      {/* Block day button — Admin only, future days */}
                      {isAdmin && !isPast && !movingAppt && (
                        <div style={{ display:"flex", gap:5 }}>
                          {/* วันหยุดบริษัท toggle */}
                          <button onClick={e=>{e.stopPropagation();toggleHoliday(key);}}
                            title={isHoliday?"ยกเลิกวันหยุดบริษัท":"ตั้งเป็นวันหยุดบริษัท"}
                            style={{ width:26,height:26,border:`0.5px solid ${isHoliday?"#fed7aa":"#e2e8f0"}`,borderRadius:7,background:isHoliday?"#fff7ed":"#f8fafc",color:isHoliday?"#c2410c":"#94a3b8",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14 }}>
                            <i className="ti ti-beach"></i>
                          </button>
                          <BlockDayBtn dateKey={key} onBlock={reason=>setDayBlocks(p=>({...p,[key]:{reason}}))} />
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Appointment rows — compact list (Admin) or full cards */}
                {!block && appts.map((a, idx) => {
                  const c = hc(a.hospId, hospitals);
                  const h = hospitals.find(x=>x.id===a.hospId);
                  const canEdit = user.role==="admin" || (user.role==="hospital" && a.hospId===user.hospId);
                  const isCancelled = a.status==="cancelled";
                  const isDuplicate = !isCancelled && appts.some((b,bi)=>bi!==idx && b.hn===a.hn && b.status!=="cancelled");
                  const hasCpapBooked = appointments.some(x=>x.hn===a.hn&&x.apptType==="cpap_trial"&&x.status!=="cancelled");
                  const updateFn = updated => setAppointments(prev=>prev.map(x=>x.id===a.id?{...x,...updated}:x));
                  const deleteFn = () => setAppointments(prev=>prev.filter(x=>x.id!==a.id));
                  return (
                    <ApptCard
                      key={a.id}
                      appt={a}
                      hosp={h}
                      color={c}
                      hospitals={hospitals}
                      canEdit={canEdit}
                      isAdmin={user.role==="admin"}
                      isTech={user.role==="tech"}
                      allAppts={appointments}
                      movingAppt={movingAppt}
                      isCancelled={isCancelled}
                      isDuplicate={isDuplicate}
                      hasCpapBooked={hasCpapBooked}
                      onStartMove={()=>setMovingAppt(a)}
                      onUpdate={updateFn}
                      onDelete={deleteFn}
                      userPin={user?.pin||""}
                      onBookCpap={src=>{
                        const exists=appointments.some(x=>x.hn===src.hn&&x.apptType==="cpap_trial"&&x.status!=="cancelled");
                        if(exists){ alert(`ผู้ป่วย ${src.name} มีนัดทดลอง CPAP อยู่แล้วในระบบ`); return; }
                        setAppointments(prev=>[...prev,{
                          id:"cpap"+Date.now(), hn:src.hn, name:src.name, phone:src.phone,
                          hospId:src.hospId, date:src.date, note:"[ต่อเนื่องจาก Sleep Test]",
                          status:"active", apptType:"cpap_trial", journeyStatus:"scheduled",
                          cpapDecision:"trial",
                          cpapTrials:[
                            {id:"tr1"+Date.now(),model:"",trialDate:src.date,returnDate:"",serialNo:"",dn:"",maskModel:"",maskOther:"",maskSize:"",note:""},
                            {id:"tr2"+Date.now(),model:"",trialDate:src.date,returnDate:"",serialNo:"",dn:"",maskModel:"",maskOther:"",maskSize:"",note:""},
                          ],
                          cancelReason:"", cancelledAt:null
                        }]);
                      }}
                      salesList={salesList}
                    />
                  );
                })}

                {/* Add appointment inline — admin + hospital, not blocked, not past */}
                {!block && !movingAppt && (user.role==="admin" || user.role==="hospital") && (
                  <AddApptInline
                    dateKey={key}
                    hospitals={hospitals}
                    defaultHospId={user.hospId || hospitals[0]?.id}
                    isAdmin={user.role==="admin"}
                    isFull={full}
                    onAdd={appt=>setAppointments(prev=>[...prev, appt])}
                  />
                )}

                {/* Assign tech row — hide if blocked */}
                {!block && (user.role!=="hospital") && (assigned.length>0||appts.length>0) && (
                  <AssignRow key={key} dateKey={key} techs={techs} assigned={assigned} checked={checked} canEdit={user.role==="admin"} canCheckin={user.role==="admin"} onToggleAssign={(id)=>{ const h=activeAppts[0]?.hospId||allAppts[0]?.hospId||null; toggleAssign(key,id,h); }} onToggleCheckin={id=>toggleCheckin(key,id)} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT: stats panel */}
      <div style={{ width:272,...FL,flexShrink:0,borderLeft:`1px solid ${T.line}`,background:T.card,overflowY:"auto" }}>

        {/* ── Deadline Alerts (Admin only) ── */}
        {user.role==="admin" && (() => {
          const alerts = appointments
            .map(a=>({ ...a, dl:calcDeadline(a) }))
            .filter(a=>a.dl && (a.dl.isUrgent||a.dl.isOverdue))
            .sort((a,b)=>a.dl.remaining-b.dl.remaining);
          if(!alerts.length) return null;
          return (
            <div style={{ padding:"14px 16px", borderBottom:`1px solid ${T.line}`, background:"#fff7ed" }}>
              <div style={{ fontSize:13,fontWeight:700,color:"#c2410c",display:"flex",alignItems:"center",gap:6,marginBottom:10 }}>
                <i className="ti ti-bell-ringing" style={{ fontSize:15 }}></i>
                ใกล้ครบกำหนดออกผล ({alerts.length} ราย)
              </div>
              <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
                {alerts.slice(0,5).map(a=>{
                  const h=hospitals.find(x=>x.id===a.hospId);
                  const col=a.dl.isOverdue?"#dc2626":"#c2410c";
                  const bg=a.dl.isOverdue?"#fee2e2":"#fef9c3";
                  return (
                    <div key={a.id} style={{ padding:"8px 10px",background:bg,borderRadius:9,border:`1px solid ${col}30` }}>
                      <div style={{ fontSize:14,fontWeight:700,color:col }}>{a.name}</div>
                      <div style={{ fontSize:12,color:col,opacity:.8,marginTop:2 }}>HN {a.hn} · {h?.name}</div>
                      <div style={{ fontSize:12,fontWeight:700,color:col,marginTop:3,display:"flex",alignItems:"center",gap:4 }}>
                        <i className="ti ti-clock" style={{ fontSize:13 }}></i>
                        {a.dl.isOverdue
                          ? `เกินกำหนด ${Math.abs(a.dl.remaining)} วัน!`
                          : `เหลือ ${a.dl.remaining} วัน (${a.dl.days} วัน)`
                        }
                      </div>
                    </div>
                  );
                })}
                {alerts.length>5 && <div style={{ fontSize:12,color:"#c2410c",textAlign:"center" }}>และอีก {alerts.length-5} ราย...</div>}
              </div>
            </div>
          );
        })()}

        {/* Month stats */}
        <div style={{ padding:"20px 18px 16px",borderBottom:`1px solid ${T.line}` }}>
          <div style={{ fontSize:14,color:T.faint,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:14 }}>สรุป {TMF[month]} {year+543}</div>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16 }}>
            {[
              ["ti-users","นัดหมาย",monthAppts.length,T.blue,"#dbeafe"],
              ["ti-clock","เวรรวม",totalShifts,T.purple,T.purpleL],
              ["ti-check-circle","ยืนยันแล้ว",totalOk,T.green,T.greenL],
              ["ti-x","ยกเลิก",monthCancelled,T.red,T.redL],
            ].map(([ic,lb,val,col,bg])=>(
              <div key={lb} style={{ padding:"14px 13px",background:bg,borderRadius:14,border:`0.5px solid ${T.line}` }}>
                <i className={`ti ${ic}`} style={{ fontSize:18,color:col }}></i>
                <div style={{ fontSize:26,fontWeight:800,color:col,marginTop:6,lineHeight:1 }}>{val}</div>
                <div style={{ fontSize:13,color:col,opacity:.75,marginTop:3,fontWeight:500 }}>{lb}</div>
              </div>
            ))}
          </div>

          {/* EKG mini illustration */}
          <svg viewBox="0 0 236 40" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width:"100%",marginBottom:14 }}>
            <path d="M0 20 L40 20 L52 8 L64 32 L76 14 L88 20 L128 20 L140 8 L152 32 L164 14 L176 20 L236 20" stroke={T.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".3" fill="none"/>
            <circle cx="64" cy="32" r="3" fill={T.blue} opacity=".4"/>
            <circle cx="152" cy="32" r="3" fill={T.blue} opacity=".4"/>
          </svg>

          {/* Per-hospital breakdown */}
          <div style={{ fontSize:14,color:T.faint,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:10 }}>แยกตาม รพ.</div>
          {hospitals.map(h=>{
            if(user.role==="hospital"&&h.id!==user.hospId) return null;
            const cnt=monthAppts.filter(a=>a.hospId===h.id).length;
            if(!cnt) return null;
            const c=hc(h.id,hospitals);
            return (
              <div key={h.id} style={{ ...R,justifyContent:"space-between",marginBottom:9 }}>
                <div style={{ ...R,gap:8 }}>
                  <span style={{ width:10,height:10,borderRadius:"50%",background:c.dot,flexShrink:0 }}></span>
                  <div>
                    <div style={{ fontSize:14,color:T.ink,fontWeight:600 }}>{h.name}</div>
                    {h.cap===1&&<div style={{ fontSize:12,color:T.faint }}>cap 1/วัน</div>}
                  </div>
                </div>
                <span style={{ fontSize:15,fontWeight:800,color:T.ink }}>{cnt}</span>
              </div>
            );
          })}
        </div>

        {/* Per-tech shift summary */}
        {user.role!=="hospital" && (
          <div style={{ padding:"18px 18px" }}>
            <div style={{ fontSize:14,color:T.faint,fontWeight:700,textTransform:"uppercase",letterSpacing:".06em",marginBottom:14 }}>Sleep Tech เดือนนี้</div>
            {techs.map((t,i)=>{
              const c=TPOOL[i%TPOOL.length];
              const pfx=`${year}-${String(month+1).padStart(2,"0")}`;
              const myA=Object.entries(assignments).filter(([k,v])=>k.startsWith(pfx)&&v.includes(t.id)).length;
              const myC=Object.entries(checkins).filter(([k,v])=>k.startsWith(pfx)&&v.includes(t.id)).length;
              const pct=myA>0?Math.round(myC/myA*100):0;
              const myDays=Object.entries(assignments).filter(([k,v])=>k.startsWith(pfx)&&v.includes(t.id)).map(([k])=>k).sort();
              return (
                <div key={t.id} style={{ marginBottom:12,padding:"12px 14px",background:T.surf,borderRadius:12,border:`0.5px solid ${T.line}` }}>
                  <div style={{ ...R,gap:10,marginBottom:6 }}>
                    <TAvatar tech={t} techs={techs} size={36} />
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:14,fontWeight:700,color:T.ink }}>{t.name}</div>
                      <div style={{ fontSize:13,color:T.faint,marginTop:1 }}>{myC}/{myA} เวร ยืนยันแล้ว</div>
                    </div>
                    <span style={{ fontSize:14,fontWeight:800,color:pct===100&&myA>0?T.green:pct>0?T.amber:T.faint }}>{myA>0?`${pct}%`:"—"}</span>
                  </div>
                  {myA>0&&<div style={{ height:4,borderRadius:10,background:"#e2e8f0",overflow:"hidden",marginBottom:8 }}><div style={{ width:`${pct}%`,height:"100%",background:pct===100?T.green:T.purple,borderRadius:10,transition:"width .3s" }}></div></div>}
                  {/* วันทำงาน + รพ. */}
                  {myDays.length>0&&(
                    <div style={{ display:"flex",flexWrap:"wrap",gap:4 }}>
                      {myDays.map(k=>{
                        const day=new Date(k).getDate();
                        const dayAppts=appointments.filter(a=>a.date===k&&a.status!=="cancelled");
                        const hospShorts=[...new Set(dayAppts.map(a=>hospitals.find(h=>h.id===a.hospId)?.short||"").filter(Boolean))];
                        const ok=(checkins[k]||[]).includes(t.id);
                        return (
                          <div key={k} title={hospShorts.join(", ")} style={{ fontSize:12,padding:"3px 8px",borderRadius:8,background:ok?"#dcfce7":c.bg,color:ok?"#166534":c.text,border:`0.5px solid ${ok?"#86efac":c.dot}`,display:"flex",alignItems:"center",gap:4 }}>
                            <span style={{ fontWeight:700 }}>{day}</span>
                            {hospShorts.length>0&&<span style={{ opacity:.8 }}>{hospShorts[0]}{hospShorts.length>1&&` +${hospShorts.length-1}`}</span>}
                            {ok&&<i className="ti ti-check" style={{ fontSize:11 }}></i>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Add Appointment Inline ────────────────────────────────────────────────────
function AddApptInline({ dateKey, hospitals, defaultHospId, isAdmin, isFull, onAdd }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name:"", hn:"", phone:"", hospId:defaultHospId||"", note:"", apptType:"sleep_test", sleepTestType:"full_night", paymentType:"", sleepMed:null, stopBang:"", ess:"" });
  const [err,  setErr]  = useState("");

  const save = () => {
    if(!form.name.trim()) { setErr("กรุณากรอกชื่อผู้ป่วย"); return; }
    if(!form.hn.trim())   { setErr("กรุณากรอก HN"); return; }
    if(!form.hospId)      { setErr("กรุณาเลือก รพ."); return; }
    if(isFull && !isAdmin) { setErr("ห้องเต็มแล้ว ไม่สามารถเพิ่มนัดได้ (เกิน capacity)"); return; }
    if(isFull && isAdmin) {
      const ok = window.confirm(`⚠️ วันนี้มีนัดเต็ม capacity แล้ว\nต้องการเพิ่มนัดเกิน capacity หรือไม่?`);
      if(!ok) return;
    }
    onAdd({ id:"m"+Date.now(), ...form, name:form.name.trim(), hn:form.hn.trim(), phone:form.phone.trim(), date:dateKey, status:"active", apptType:form.apptType||"sleep_test", sleepTestType:form.apptType==="sleep_test"?(form.sleepTestType||"full_night"):"", paymentType:form.paymentType||"", journeyStatus:"scheduled", sleepMed:form.sleepMed, stopBang:toScore(form.stopBang,8), ess:toEss(form.ess), cancelReason:"", cancelledAt:null });
    setForm({ name:"", hn:"", phone:"", hospId:defaultHospId||"", note:"", apptType:"sleep_test", sleepTestType:"full_night", paymentType:"", sleepMed:null, stopBang:"", ess:"" });
    setErr(""); setOpen(false);
  };

  if(!open) return (
    <>
      {/* รพ. full → ปิดระบบเด็ดขาด ไม่แสดงปุ่มเลย */}
      {isFull && !isAdmin ? (
        <div style={{ marginTop:6, padding:"9px 14px", borderRadius:10, border:"1px solid #fecaca", background:"#fef2f2", display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
          <i className="ti ti-lock" style={{ fontSize:15, color:"#dc2626" }}></i>
          <span style={{ fontSize:14, fontWeight:700, color:"#dc2626" }}>ห้องเต็ม {open} — ปิดรับนัดแล้ว</span>
        </div>
      ) : (
        <button
          onClick={e=>{ e.stopPropagation(); setOpen(true); setForm(f=>({...f,hospId:defaultHospId||hospitals[0]?.id||""})); }}
          style={{ width:"100%", marginTop:6, padding:"9px 14px", borderRadius:10, border:`1.5px dashed ${isFull?"#fca5a5":T.blueMid}`, background:isFull?"#fff5f5":"transparent", color:isFull?"#dc2626":T.blue, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
          <i className={`ti ${isFull?"ti-alert-triangle":"ti-user-plus"}`} style={{ fontSize:15 }}></i>
          {isFull ? "⚠ Admin เท่านั้น: เพิ่มนัดเกิน capacity" : "+ เพิ่มนัดหมาย"}
        </button>
      )}
    </>
  );

  return (
    <div onClick={e=>e.stopPropagation()} style={{ marginTop:8, borderRadius:14, border:`1.5px solid ${T.blue}`, background:"#f8faff", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"12px 16px 10px", background:T.blue, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <i className="ti ti-user-plus" style={{ fontSize:17, color:"white" }}></i>
          <span style={{ fontSize:15, fontWeight:700, color:"white", fontFamily:FONT }}>เพิ่มนัดหมาย — {fmtDate(dateKey)}</span>
        </div>
        <button onClick={()=>{ setOpen(false); setErr(""); }} style={{ width:26, height:26, border:"none", background:"rgba(255,255,255,.2)", borderRadius:7, color:"white", cursor:"pointer", fontSize:17, display:"flex", alignItems:"center", justifyContent:"center" }}>×</button>
      </div>

      {/* Form */}
      <div style={{ padding:"14px 16px 16px", display:"flex", flexDirection:"column", gap:10 }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {/* Name — full width */}
          <div style={{ gridColumn:"1/-1" }}>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:4, textTransform:"uppercase", letterSpacing:".04em" }}>ชื่อ-นามสกุล *</label>
            <input
              value={form.name}
              onChange={e=>setForm(f=>({...f,name:e.target.value}))}
              placeholder="เช่น น.ส.ดวงดี ดวงใจ"
              autoFocus
              style={{ width:"100%", padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box" }}
              onFocus={e=>e.target.style.borderColor=T.blue}
              onBlur={e=>e.target.style.borderColor=T.line}
            />
          </div>
          {/* HN */}
          <div>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:4, textTransform:"uppercase", letterSpacing:".04em" }}>HN *</label>
            <input
              value={form.hn}
              onChange={e=>setForm(f=>({...f,hn:e.target.value}))}
              placeholder="เช่น 12345678"
              style={{ width:"100%", padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box" }}
              onFocus={e=>e.target.style.borderColor=T.blue}
              onBlur={e=>e.target.style.borderColor=T.line}
            />
          </div>
          {/* Phone */}
          <div>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:4, textTransform:"uppercase", letterSpacing:".04em" }}>เบอร์โทร</label>
            <input
              value={form.phone}
              onChange={e=>setForm(f=>({...f,phone:e.target.value}))}
              placeholder="เช่น 081-234-5678"
              style={{ width:"100%", padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box" }}
              onFocus={e=>e.target.style.borderColor=T.blue}
              onBlur={e=>e.target.style.borderColor=T.line}
            />
          </div>
          {/* Hospital */}
          <div style={{ gridColumn:"1/-1" }}>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:4, textTransform:"uppercase", letterSpacing:".04em" }}>โรงพยาบาล *</label>
            {isAdmin ? (
              <select
                value={form.hospId}
                onChange={e=>setForm(f=>({...f,hospId:e.target.value}))}
                style={{ width:"100%", padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box" }}>
                <option value="">— เลือก รพ. —</option>
                {hospitals.map(h=><option key={h.id} value={h.id}>{h.name} (cap {h.cap}/วัน)</option>)}
              </select>
            ) : (
              <div style={{ padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.blueMid}`, borderRadius:10, background:"#eff6ff", color:T.blue, fontWeight:600 }}>
                {hospitals.find(h=>h.id===form.hospId)?.name || "—"}
              </div>
            )}
          </div>
          {/* Appt type */}
          <div style={{ gridColumn:"1/-1" }}>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:".04em" }}>ประเภทนัดหมาย *</label>
            <div style={{ display:"flex", gap:8 }}>
              {[["sleep_test","Sleep Test","ti-activity","#1e40af","#dbeafe"],["cpap_trial","ทดลอง CPAP","ti-device-heart-monitor","#5b21b6","#ede9fe"]].map(([val,lb,ic,col,bg])=>(
                <div key={val} onClick={()=>setForm(f=>({...f,apptType:val}))}
                  style={{ flex:1, padding:"10px 12px", borderRadius:11, cursor:"pointer", border: form.apptType===val?`2px solid ${col}`:`1px solid ${T.line}`, background:form.apptType===val?bg:"white", display:"flex", alignItems:"center", gap:8, transition:"all .15s" }}>
                  <i className={`ti ${ic}`} style={{ fontSize:18, color:col }}></i>
                  <span style={{ fontSize:14, fontWeight:form.apptType===val?700:400, color:form.apptType===val?col:T.muted }}>{lb}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Sleep Test Type — แสดงเฉพาะ Sleep Test */}
          {form.apptType==="sleep_test" && (
            <div style={{ gridColumn:"1/-1" }}>
              <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:".04em" }}>ประเภทการตรวจ</label>
              <div style={{ display:"flex", gap:8 }}>
                {[["full_night","Full Night","ti-moon","#1e40af","#dbeafe"],["split_night","Split Night","ti-moon-half","#7c3aed","#ede9fe"]].map(([val,lb,ic,col,bg])=>(
                  <div key={val} onClick={()=>setForm(f=>({...f,sleepTestType:val}))}
                    style={{ flex:1, padding:"9px 12px", borderRadius:10, cursor:"pointer", border: form.sleepTestType===val?`2px solid ${col}`:`1px solid ${T.line}`, background:form.sleepTestType===val?bg:"white", display:"flex", alignItems:"center", gap:8, transition:"all .15s" }}>
                    <i className={`ti ${ic}`} style={{ fontSize:17, color:col }}></i>
                    <div>
                      <div style={{ fontSize:14, fontWeight:form.sleepTestType===val?700:400, color:form.sleepTestType===val?col:T.muted }}>{lb}</div>
                      <div style={{ fontSize:12, color:col, opacity:.7 }}>{val==="full_night"?"ทั้งคืน (≥6 ชม.)":"ครึ่งคืน (Dx+Tx)"}</div>
                    </div>
                  </div>
                ))}
              </div>
              {/* ยานอนหลับ */}
              <div style={{ marginTop:10 }}>
                <div style={{ fontSize:13, fontWeight:600, color:T.navy, marginBottom:6, display:"flex", alignItems:"center", gap:5 }}>
                  <i className="ti ti-pill" style={{ fontSize:14, color:"#854d0e" }}></i>
                  ต้องการยานอนหลับ
                </div>
                <div style={{ display:"flex", gap:8 }}>
                  {[["ใช่",true,"#fef9c3","#854d0e","#fde047"],["ไม่ใช่",false,"#f0fdf4","#166534","#86efac"],["ไม่ระบุ",null,"#f8fafc","#64748b","#e2e8f0"]].map(([lb,val,bg,col,border])=>(
                    <div key={String(lb)} onClick={()=>setForm(f=>({...f,sleepMed:val}))}
                      style={{ flex:1, padding:"9px 10px", borderRadius:9, cursor:"pointer", textAlign:"center",
                        border:`1.5px solid ${form.sleepMed===val?border:"#e2e8f0"}`,
                        background:form.sleepMed===val?bg:"white",
                        color:form.sleepMed===val?col:T.muted,
                        fontSize:14, fontWeight:form.sleepMed===val?700:400, transition:"all .12s" }}>
                      {lb}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {/* คะแนนคัดกรอง STOP-Bang / ESS */}
          <ScreeningInputs stopBang={form.stopBang} ess={form.ess} onChange={(k,v)=>setForm(f=>({...f,[k]:v}))} />
          {/* Payment type / สิทธิ์ */}
          <div style={{ gridColumn:"1/-1" }}>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:".04em" }}>สิทธิ์การรักษา</label>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6 }}>
              {PAYMENT_TYPES.map(pt=>{
                const on = form.paymentType===pt.key;
                return (
                  <div key={pt.key} onClick={()=>setForm(f=>({...f,paymentType:on?"":pt.key}))}
                    style={{ padding:"7px 10px", borderRadius:9, cursor:"pointer", border:on?`1.5px solid ${pt.color}`:`0.5px solid ${T.line}`, background:on?pt.bg:"white", display:"flex", alignItems:"center", gap:6, transition:"all .12s" }}>
                    {pt.fastResult && <i className="ti ti-bolt" style={{ fontSize:13, color:pt.color, flexShrink:0 }}></i>}
                    <span style={{ fontSize:13, fontWeight:on?700:400, color:on?pt.color:T.muted, lineHeight:1.3 }}>{pt.label}</span>
                  </div>
                );
              })}
            </div>
            {form.paymentType && PAYMENT_TYPES.find(p=>p.key===form.paymentType)?.fastResult && (
              <div style={{ marginTop:6, padding:"6px 11px", background:"#fef9c3", borderRadius:8, fontSize:13, color:"#92400e", display:"flex", alignItems:"center", gap:6 }}>
                <i className="ti ti-bolt" style={{ fontSize:14 }}></i>
                สิทธิ์นี้ผลออกภายใน 14 วัน
              </div>
            )}
          </div>
          {/* Note */}
          <div style={{ gridColumn:"1/-1" }}>
            <label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:4, textTransform:"uppercase", letterSpacing:".04em" }}>หมายเหตุ</label>
            <input
              value={form.note}
              onChange={e=>setForm(f=>({...f,note:e.target.value}))}
              placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ)"
              style={{ width:"100%", padding:"10px 13px", fontSize:15, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box" }}
              onFocus={e=>e.target.style.borderColor=T.blue}
              onBlur={e=>e.target.style.borderColor=T.line}
            />
          </div>
        </div>

        {err && (
          <div style={{ padding:"9px 13px", background:T.redL, border:`0.5px solid #fecaca`, borderRadius:9, fontSize:14, color:T.red, display:"flex", alignItems:"center", gap:7 }}>
            <i className="ti ti-alert-circle" style={{ fontSize:16 }}></i>{err}
          </div>
        )}

        <div style={{ display:"flex", gap:9, marginTop:2 }}>
          <button onClick={save} style={{ flex:1, padding:"12px", fontSize:15, fontWeight:700, borderRadius:11, background:T.blue, color:"white", border:"none", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
            <i className="ti ti-calendar-plus" style={{ fontSize:17 }}></i> บันทึกนัดหมาย
          </button>
          <button onClick={()=>{ setOpen(false); setErr(""); }} style={{ padding:"12px 18px", fontSize:14, fontWeight:600, borderRadius:11, background:"transparent", color:T.muted, border:`1.5px solid ${T.line}`, cursor:"pointer", fontFamily:FONT }}>
            ยกเลิก
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Excel Export ──────────────────────────────────────────────────────────────
// ── Tech Pay Rates ─────────────────────────────────────────────────────────────
const DEFAULT_RATE = { rate1:675, rate2:607.5, scoreRate:350 };
// rate1 = ค่าติด 1 case/วัน, rate2 = ค่าติด 2+ case/วัน, scoreRate = ค่า score/อ่านผล

const INIT_SALES = [
  "สิทธินนท์ บุญแทน",
  "กรรณิกา ศรีลาพัฒน์",
  "ชญานิศ พอจิต",
  "ปานิดา จันติบุตร",
  "พรรณพัชร ถิ่นถา",
  "ปภพ ปัญญาศรีวินิจ",
  "ฐิตาภัสร์ วุฒิศรัณย์พร",
];

const CPAP_MODELS = [
  "ResMed AirSense 10 AutoSet",
  "ResMed AirSense 11 AutoSet",
  "ResMed AirMini",
  "ResMed AirCurve 10 VAuto (BiPAP)",
  "ResMed AirCurve 10 S (BiPAP)",
  "Hindmed Auto CPAP",
  "Hindmed BiPAP",
  "VentMed Auto CPAP",
  "อื่นๆ",
];

const MASK_MODELS = [
  "ResMed AirFit F20 (Full Face)",
  "ResMed AirFit F30i (Full Face)",
  "ResMed AirFit N20 (Nasal)",
  "ResMed AirFit N30i (Nasal)",
  "ResMed AirFit P10 (Nasal Pillow)",
  "ResMed AirTouch F20 (Full Face Memory Foam)",
  "Hingmed Nasal Mask Size M",
  "Hingmed Nasal Mask Size L",
  "Hingmed Full Face Mask Size M",
  "Hingmed Full Face Mask Size L",
  "อื่นๆ (พิมพ์เอง)",
];

const MASK_SIZES = ["XS","S","M","L","XL","SW (Small-Wide)","MW (Medium-Wide)"];

// ── สิทธิ์การรักษา ────────────────────────────────────────────────────────────
const PAYMENT_TYPES = [
  { key:"social_security",  label:"สิทธิ์ประกันสังคม",    short:"ปสส.",       color:"#1e40af", bg:"#dbeafe",  fastResult:false },
  { key:"health_insurance", label:"สิทธิ์ประกันสุขภาพ",   short:"ประกัน",     color:"#065f46", bg:"#d1fae5",  fastResult:false },
  { key:"direct_billing",   label:"สิทธิ์เบิกจ่ายตรง",    short:"เบิกตรง",   color:"#7c3aed", bg:"#ede9fe",  fastResult:false },
  { key:"civil_servant",    label:"สิทธิ์เบิก-กรมบัญชีกลาง", short:"กรมบัญชี", color:"#0e7490", bg:"#cffafe",  fastResult:false },
  { key:"vip",              label:"VIP",                   short:"VIP",        color:"#b45309", bg:"#fef9c3",  fastResult:true  },
  { key:"self_pay",         label:"เงินสด (Self Pay)",     short:"เงินสด",    color:"#059669", bg:"#d1fae5",  fastResult:true  },
  { key:"state_enterprise", label:"รัฐวิสาหกิจ",            short:"รัฐวิสา",   color:"#0369a1", bg:"#e0f2fe",  fastResult:false },
];
// VIP + Self Pay → ผลออกภายใน 14 วัน

// ── ระยะเวลาผลออก & การแจ้งเตือน ────────────────────────────────────────────
const RESULT_DAYS = (paymentType) => {
  const pt = PAYMENT_TYPES.find(p=>p.key===paymentType);
  return pt?.fastResult ? 14 : 30;
};

function calcDeadline(appt) {
  // ใช้วันนัด + จำนวนวันตาม paymentType
  if(!appt.date || appt.status==="cancelled") return null;
  // เฉพาะ sleep_test ที่ยังไม่ออกผล
  if(appt.apptType!=="sleep_test") return null;
  if(["result_ready","consulted"].includes(appt.journeyStatus)) return null;
  const testDate  = new Date(appt.date);
  const days      = RESULT_DAYS(appt.paymentType);
  const deadline  = new Date(testDate.getTime() + days*864e5);
  const today     = new Date();
  const remaining = Math.ceil((deadline - today)/864e5);
  return { deadline, days, remaining, isUrgent: remaining<=5, isOverdue: remaining<0 };
}

// ── สถานะใบแจ้งหนี้ CPAP ─────────────────────────────────────────────────────
const READING_FEES = { social_security:1500, civil_servant:1500, health_insurance:2000, self_pay:2000, state_enterprise:2000, direct_billing:2000, vip:2000 };

const BILLING_STATUS = [
  { key:"pending", label:"ยังไม่วางบิล", color:T.amber, bg:"#fef9c3" },
  { key:"billed",  label:"วางบิลแล้ว",   color:"#1e40af", bg:"#dbeafe" },
  { key:"paid",    label:"รับเงินแล้ว",   color:"#059669", bg:"#d1fae5" },
];

// ── Comprehensive Excel Export ─────────────────────────────────────────────────
function exportToExcel(appts, hospitals, techs, assignments, checkins, techRates) {
  const JOURNEY_LABEL = {
    scheduled:"รอตรวจ", tested:"ตรวจแล้ว", waiting_result:"รอแพทย์อ่านผล",
    result_ready:"ผลออกแล้ว", consulted:"ฟังผลแล้ว",
    trialed:"ทดลองแล้ว", received_device:"รับเครื่องแล้ว",
  };
  const AHI_LABEL = {
    normal:"Normal (AHI < 5)", mild:"Mild (AHI 5–14)",
    mild_comorbid:"Mild with HTN/CAD/Stroke", moderate:"Moderate (AHI 15–29)", severe:"Severe (AHI ≥ 30)",
  };

  const header = [
    // ข้อมูลผู้ป่วย
    "HN","ชื่อ-นามสกุล","เบอร์โทร","วันนัดหมาย","เดือน","ปี",
    "โรงพยาบาล","จังหวัด","ประเภทนัด","Journey Status","สถานะนัด","เหตุผลยกเลิก",
    // Sleep Test
    "AHI รวม","AHI Level","SpO2 Min (%)","SpO2 Mean (%)","Time < 90% (นาที)",
    "Total Sleep Time (นาที)","Sleep Efficiency (%)","Diagnosis","คำแนะนำ",
    // CPAP Trial
    "รุ่นทดลองที่ 1","วันทดลองที่ 1",
    "รุ่นทดลองที่ 2","วันทดลองที่ 2",
    "รุ่นทดลองที่ 3","วันทดลองที่ 3",
    "ตัดสินใจ",
    // ซื้อ
    "รุ่นที่ซื้อ","วันที่ซื้อ","ซื้อโดยไม่ทดลอง",
    // Tech & Pay
    "Sleep Tech","ค่าติด (บาท)","ค่า Score (บาท)","รวม (บาท)",
    "หมายเหตุ",
  ];

  const rows = appts.map(a=>{
    const h    = hospitals.find(x=>x.id===a.hospId);
    const d    = new Date(a.date);
    const rep  = a.sleepReport || {};
    const trials = a.cpapTrials || [];

    // หา tech ที่ assigned วันนั้น
    const dayTechs = (assignments[a.date]||[]).map(tid=>techs.find(t=>t.id===tid)).filter(Boolean);
    const techNames = dayTechs.map(t=>t.name).join(", ");

    // คำนวณค่าตอบแทน tech
    const dayApptCount = appts.filter(x=>x.date===a.date && x.hospId===a.hospId && x.status!=="cancelled").length;
    let pay = 0;
    if(dayTechs.length>0){
      const r = (techRates||{})[dayTechs[0]?.id] || DEFAULT_RATE;
      pay = dayApptCount>=2 ? r.rate2 : r.rate1;
    }
    const scorePay = rep.ahi ? (((techRates||{})[dayTechs[0]?.id] || DEFAULT_RATE).scoreRate) : 0;

    // CPAP decision label
    const decisionLabel = {
      not_decided:"ยังไม่ตัดสินใจ", trial:"ทดลองเครื่อง",
      purchased_after_trial:"ซื้อหลังทดลอง", purchase_direct:"ซื้อโดยไม่ทดลอง", purchase_other:"ซื้อกับบริษัทอื่น",
    }[a.cpapDecision||"not_decided"]||"";

    return [
      a.hn, a.name, a.phone||"",
      a.date, d.getMonth()+1, d.getFullYear()+543,
      h?.name||"", h?.city||"",
      a.apptType==="cpap_trial"?"ทดลอง CPAP":"Sleep Test",
      JOURNEY_LABEL[a.journeyStatus||"scheduled"]||"",
      a.status==="cancelled"?"ยกเลิก":"ปกติ",
      a.cancelReason||"",
      // Sleep Test
      rep.ahi||"", AHI_LABEL[rep.ahiLevel]||"",
      rep.spo2Min||"", rep.spo2Mean||"", rep.timeBelow90||"",
      rep.totalSleepTime||"", rep.sleepEfficiency||"",
      rep.diagnosis||"", (rep.recommendation||[]).join("; "),
      // Trials
      trials[0]?.model||"", trials[0]?.trialDate||"",
      trials[1]?.model||"", trials[1]?.trialDate||"",
      trials[2]?.model||"", trials[2]?.trialDate||"",
      decisionLabel,
      // Purchase
      a.cpapPurchase?.model||"", a.cpapPurchase?.purchaseDate||"",
      a.cpapDecision==="purchase_direct"?"ใช่":"",
      // Tech & Pay
      techNames,
      dayApptCount>0 ? pay : "",
      rep.ahi ? scorePay : "",
      dayApptCount>0 ? (pay + (rep.ahi?scorePay:0)) : "",
      a.note||"",
    ];
  });

  const lines = [header,...rows];
  exportToXLS(lines[0], lines.slice(1), `3n-data-${new Date().toISOString().slice(0,10)}`);
}

// ── CPAP Criteria Modal ──────────────────────────────────────────────────────
function CpapCriteriaModal({ onClose }) {
  const [section, setSection] = useState("eligibility");
  const tabs = [
    { id:"eligibility", label:"เงื่อนไขผู้ป่วย",   icon:"ti-user-check"           },
    { id:"rates",       label:"อัตราการเบิกจ่าย", icon:"ti-currency-baht"        },
    { id:"device",      label:"คุณสมบัติเครื่อง",  icon:"ti-device-heart-monitor" },
    { id:"warranty",    label:"การรับประกัน",       icon:"ti-shield-check"         },
  ];
  return (
    <div onClick={e=>{if(e.target===e.currentTarget)onClose();}}
      style={{position:"fixed",inset:0,zIndex:10000,background:"rgba(5,15,50,0.85)",backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16,fontFamily:FONT}}>
      <div style={{width:"100%",maxWidth:620,maxHeight:"92vh",background:"#ffffff",borderRadius:20,overflow:"hidden",display:"flex",flexDirection:"column",boxShadow:"0 40px 100px rgba(0,0,0,.55)"}}>

        {/* Header */}
        <div style={{padding:"16px 20px",background:"linear-gradient(135deg,#0c1445,#7c3aed)",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
            <div>
              <div style={{fontSize:15,fontWeight:800,color:"white",display:"flex",alignItems:"center",gap:8}}>
                <i className="ti ti-file-certificate" style={{fontSize:17}}></i>
                หลักเกณฑ์การเบิกจ่าย CPAP — ประกันสังคม
              </div>
              <div style={{fontSize:12,color:"rgba(255,255,255,.6)",marginTop:2}}>
                ประกาศคณะกรรมการการแพทย์ฯ ลงวันที่ ๑๖ มิถุนายน พ.ศ. ๒๕๖๙
              </div>
            </div>
            <button onClick={onClose} style={{width:30,height:30,borderRadius:8,background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
          </div>
          {/* Tabs */}
          <div style={{display:"flex",gap:6}}>
            {tabs.map(t=>(
              <button key={t.id} onClick={()=>setSection(t.id)}
                style={{padding:"6px 13px",fontSize:13,fontWeight:600,borderRadius:20,border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5,
                  background:section===t.id?"white":"rgba(255,255,255,.15)",
                  color:section===t.id?"#7c3aed":"rgba(255,255,255,.8)"}}>
                <i className={`ti ${t.icon}`} style={{fontSize:14}}></i>{t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div style={{flex:1,overflowY:"auto",minHeight:0,padding:"18px 20px",display:"flex",flexDirection:"column",gap:12}}>

          {/* ── Tab 1: เงื่อนไขผู้ป่วย ── */}
          {section==="eligibility" && (<>
            <div style={{padding:"10px 14px",background:"#ede9fe",borderRadius:10,border:"0.5px solid #a78bfa",fontSize:14,color:"#5b21b6",lineHeight:1.7}}>
              <i className="ti ti-info-circle" style={{marginRight:6,fontSize:14}}></i>
              ผู้ป่วยต้องผ่าน <strong>เงื่อนไขข้อใดข้อหนึ่ง</strong> และผ่านการทดลองใช้เครื่อง PAP
              เฉลี่ยอย่างน้อย <strong>4 ชม./คืน ≥ 1–2 สัปดาห์</strong> ในเครื่องแรก
            </div>
            {[
              {no:"๑", color:"#7c3aed", bg:"#ede9fe", border:"#a78bfa",
                title:"Severe OSA", badge:"AHI ≥ 30 ครั้ง/ชม.",
                desc:"ระดับความรุนแรงมาก (AHI ≥ 30 ครั้ง/ชม.)"},
              {no:"๒", color:"#dc2626", bg:"#fee2e2", border:"#fca5a5",
                title:"Moderate OSA + โรคร่วม", badge:"AHI 15–29 ครั้ง/ชม.",
                desc:"ระดับปานกลาง (AHI 15–29 ครั้ง/ชม.) ร่วมกับโรคใดโรคหนึ่ง:",
                bullets:["Stroke / โรคสมองขาดเลือด","Myocardial infarction / กล้ามเนื้อหัวใจขาดเลือด","ภาวะหัวใจล้มเหลว","Refractory HT: SBP/DBP ≥ 140/90 mmHg ขณะรับยาลดความดันโลหิต ≥ 3 กลุ่ม"]},
            ].map(item=>(
              <div key={item.no} style={{padding:"12px 16px",background:item.bg,borderRadius:12,border:`1.5px solid ${item.border}`}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                  <div style={{width:30,height:30,borderRadius:8,background:item.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <span style={{fontSize:14,fontWeight:800,color:"white"}}>{item.no}</span>
                  </div>
                  <div>
                    <div style={{fontSize:14,fontWeight:700,color:item.color}}>{item.title}</div>
                    <span style={{fontSize:12,padding:"1px 8px",borderRadius:20,background:item.color,color:"white",fontWeight:600}}>{item.badge}</span>
                  </div>
                </div>
                <div style={{fontSize:14,color:item.color,lineHeight:1.7,opacity:.9}}>{item.desc}</div>
                {item.bullets&&<ul style={{margin:"6px 0 0 4px",padding:"0 0 0 16px",fontSize:14,color:item.color,lineHeight:1.8,opacity:.85}}>{item.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul>}
              </div>
            ))}
            <div style={{padding:"10px 14px",background:"#f0f9ff",borderRadius:10,border:"0.5px solid #bae6fd",fontSize:13,color:"#0369a1",lineHeight:1.7}}>
              <strong>เงื่อนไขการต่ออายุ:</strong> ใช้เครื่องเฉลี่ย ≥ 4 ชม./วัน ≥ 70% ของระยะเวลา
              อย่างน้อย 3 เดือน พร้อมเอกสารยืนยัน (ข้อ ๒ ในตาราง)
            </div>
          </>)}

          {/* ── Tab 2: อัตราการเบิกจ่าย ── */}
          {section==="rates" && (<>
            <div style={{padding:"10px 14px",background:"#f0fdf4",borderRadius:10,border:"0.5px solid #86efac",fontSize:14,color:"#166534",lineHeight:1.7,marginBottom:4}}>
              <i className="ti ti-currency-baht" style={{marginRight:6,fontSize:14}}></i>
              อัตราที่สำนักงานประกันสังคมกำหนด — สถานพยาบาลเบิกได้ไม่เกินอัตราต่อไปนี้
            </div>
            {[
              {label:"PSG ชนิดที่ ๑", sub:"มีเจ้าหน้าที่เฝ้าติดตามขณะตรวจทั้งคืน", price:"7,000", color:"#1e40af", bg:"#dbeafe", border:"#93c5fd", icon:"ti-stethoscope"},
              {label:"PSG ชนิดที่ ๒", sub:"การตรวจวัดเหมือนชนิดที่ ๑ เว้นแต่ไม่มีเจ้าหน้าที่เฝ้า", price:"6,000", color:"#7c3aed", bg:"#ede9fe", border:"#a78bfa", icon:"ti-stethoscope"},
              {label:"เครื่อง PAP + อุปกรณ์เสริม (รหัส ๓๐๑๒)", sub:"ต่อชุด — ใช้ร่วมกับหน้ากากครอบจมูกหรือปาก", price:"20,000", color:"#059669", bg:"#d1fae5", border:"#6ee7b7", icon:"ti-device-heart-monitor"},
              {label:"หน้ากากครอบจมูก/ปาก (รหัส ๓๐๑๓)", sub:"ต่อชิ้น (ครั้งที่ ๒ เป็นต้นไป) — ใช้อยู่ชำรุด/ใช้งานไม่ได้ ≤ 1 ชิ้น/ปี", price:"4,000", color:"#d97706", bg:"#fef9c3", border:"#fde047", icon:"ti-shield"},
            ].map((r,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:14,padding:"13px 16px",background:r.bg,borderRadius:12,border:`1.5px solid ${r.border}`}}>
                <div style={{width:38,height:38,borderRadius:10,background:r.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <i className={`ti ${r.icon}`} style={{fontSize:18,color:"white"}}></i>
                </div>
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:700,color:r.color}}>{r.label}</div>
                  <div style={{fontSize:13,color:r.color,opacity:.8,marginTop:2,lineHeight:1.5}}>{r.sub}</div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontSize:18,fontWeight:800,color:r.color}}>{r.price}</div>
                  <div style={{fontSize:12,color:r.color,opacity:.7}}>บาท</div>
                </div>
              </div>
            ))}
            <div style={{padding:"10px 14px",background:"#fff7ed",borderRadius:10,border:"0.5px solid #fed7aa",fontSize:13,color:"#92400e",lineHeight:1.7}}>
              <i className="ti ti-alert-triangle" style={{marginRight:6,fontSize:14}}></i>
              <strong>หมายเหตุ:</strong> ค่ากรองอากาศ (Filter), กระดาษกรอง และแผ่นกรองฟองน้ำ
              รวมอยู่ในค่าบริการของสถานพยาบาลแล้ว ไม่เบิกแยก
            </div>
          </>)}

          {/* ── Tab 3: คุณสมบัติเครื่อง ── */}
          {section==="device" && (<>
            <div style={{fontSize:14,fontWeight:700,color:T.navy,marginBottom:4}}>คุณสมบัติเครื่องอัดอากาศแรงดันบวก (PAP)</div>
            {[
              "สถานพยาบาลต้องจัดหาเครื่องที่มีการรับประกันตัวเครื่อง ≥ 5 ปี",
              "ต้องเป็นเครื่องที่ผ่านการรับรองคุณภาพมาตรฐานจากสำนักงาน อย.",
              "เป็นเครื่องอัดอากาศแรงดันบวก ระดับแรงดัน 1 ระดับ (CPAP) หรือ 2 ระดับ (BiPAP) หรือแบบอัตโนมัติ (Auto)",
              "สามารถคำนวณและออกบันทึกการใช้เครื่องขณะให้รักษาด้วยแรงดันบวกเป็นร้อยละของจำนวนวันที่ใช้เฉลี่ย ≥ 4 ชม./วัน ต่อเนื่อง ≥ 1 ปี",
              "บริษัทที่จำหน่ายต้องมีระบบติดตามผลและให้ความรู้แก่ผู้ประกันตน (PAP Education)",
            ].map((txt,i)=>(
              <div key={i} style={{display:"flex",gap:10,padding:"9px 12px",background:"#f8fafc",borderRadius:9,border:"0.5px solid #e2e8f0"}}>
                <div style={{width:22,height:22,borderRadius:6,background:"#7c3aed",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}>
                  <span style={{fontSize:13,fontWeight:700,color:"white"}}>{i+1}</span>
                </div>
                <div style={{fontSize:14,color:T.ink,lineHeight:1.7}}>{txt}</div>
              </div>
            ))}
            <div style={{fontSize:14,fontWeight:700,color:T.navy,marginTop:4,marginBottom:4}}>คุณสมบัติแพทย์ผู้สั่งใช้เครื่อง</div>
            {["อายุรแพทย์/กุมารแพทย์โรคระบบการหายใจและภาวะวิกฤตฯ สาขาประสาทวิทยา",
              "แพทย์ผู้เชี่ยวชาญโสต ศอ นาสิก อายุรแพทย์สาขาประสาทวิทยา","จิตแพทย์การนอนหลับ",
            ].map((txt,i)=>(
              <div key={i} style={{display:"flex",gap:10,padding:"8px 12px",background:"#faf5ff",borderRadius:9,border:"0.5px solid #ddd6fe"}}>
                <i className="ti ti-stethoscope" style={{fontSize:15,color:"#7c3aed",flexShrink:0,marginTop:2}}></i>
                <div style={{fontSize:14,color:"#5b21b6",lineHeight:1.6}}>{txt}</div>
              </div>
            ))}
          </>)}

        </div>

          {/* ── Tab 4: การรับประกัน ── */}
          {section==="warranty" && (<>
            <div style={{padding:"10px 14px",background:"#f0fdf4",borderRadius:10,border:"0.5px solid #86efac",fontSize:14,color:"#166534",lineHeight:1.7}}>
              <i className="ti ti-shield-check" style={{marginRight:6,fontSize:14}}></i>
              <strong>บริษัท สามเอ็น จำกัด</strong> รับประกันตัวเครื่อง CPAP/BiPAP <strong>5 ปี</strong> ภายใต้เงื่อนไขต่อไปนี้
            </div>
            {[
              {icon:"ti-check",color:"#059669",bg:"#d1fae5",border:"#6ee7b7",title:"ครอบคลุม",items:[
                "ความบกพร่องจากกระบวนการผลิต หรือชิ้นส่วนภายในเครื่องผิดปกติ",
                "เฉพาะตัวเครื่องอัดอากาศแรงดันบวก (ไม่รวม Humidifier, ท่อลม, หน้ากาก, filter)",
                "การใช้งานเฉลี่ยไม่เกิน 12 ชม./วัน เพื่อรักษา OSA",
              ]},
              {icon:"ti-x",color:"#dc2626",bg:"#fee2e2",border:"#fca5a5",title:"ไม่ครอบคลุม",items:[
                "การเสื่อมสภาพตามอายุการใช้งาน (เสียงลม, เสียงจากการหายใจ)",
                "น้ำเข้าเครื่อง, ตกหล่น, แมลงหรือสิ่งแปลกปลอมเข้า",
                "ใช้อุปกรณ์ไม่ได้มาตรฐานผู้ผลิต หรือใช้งานผิดวัตถุประสงค์",
                "แกะ ดัดแปลง หรือซ่อมโดยผู้ไม่ได้รับอนุญาต",
                "โอนสิทธิ์ให้บุคคลอื่น (การรับประกันเป็นสิทธิ์เฉพาะตัวผู้ป่วย)",
                "เหตุสุดวิสัย: ไฟฟ้ากระชาก น้ำท่วม ฟ้าผ่า อัคคีภัย",
              ]},
              {icon:"ti-tool",color:"#d97706",bg:"#fef9c3",border:"#fde047",title:"เงื่อนไขสำคัญ",items:[
                "ต้องนำเครื่องตรวจเช็ค/บำรุงรักษาอย่างน้อย ปีละ 1 ครั้ง (หากไม่ทำ → สิ้นสุดการรับประกัน)",
                "ต้องติดตามผลการรักษากับสถานพยาบาลที่ใช้สิทธิ์ต่อเนื่อง",
                "เครื่องต้องมีข้อมูลการใช้งาน (Usage Data) ที่ตรวจสอบได้",
                "ผู้รับบริการต้องแสดงหลักฐานยืนยันตัวตนเมื่อนำเครื่องเข้ารับบริการ",
              ]},
            ].map((sec,i)=>(
              <div key={i} style={{padding:"12px 14px",background:sec.bg,borderRadius:12,border:`1px solid ${sec.border}`}}>
                <div style={{fontSize:14,fontWeight:700,color:sec.color,display:"flex",alignItems:"center",gap:6,marginBottom:8}}>
                  <i className={`ti ${sec.icon}`} style={{fontSize:14}}></i>{sec.title}
                </div>
                <ul style={{margin:0,padding:"0 0 0 16px",fontSize:14,color:sec.color,lineHeight:1.9,opacity:.9}}>
                  {sec.items.map((it,j)=><li key={j}>{it}</li>)}
                </ul>
              </div>
            ))}
            <div style={{padding:"10px 14px",background:"#f8fafc",borderRadius:10,border:"0.5px solid #e2e8f0",fontSize:13,color:"#64748b",lineHeight:1.7}}>
              <i className="ti ti-info-circle" style={{marginRight:6,fontSize:14}}></i>
              การรับประกันครอบคลุมเฉพาะการตรวจสอบ ซ่อม หรือเปลี่ยนชิ้นส่วน <strong>ไม่รวม</strong> ค่าเดินทาง ค่าขนส่ง ค่าเช่าเครื่องทดแทน หรือความเสียหายทางอ้อม
            </div>
          </>)}

        {/* Footer */}
        <div style={{padding:"11px 20px",borderTop:"0.5px solid #e2e8f0",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,background:"#f8fafc"}}>
          <span style={{fontSize:12,color:T.faint}}>ประกาศ ณ วันที่ ๑๖ มิถุนายน พ.ศ. ๒๕๖๙ • นายสุรเดช วลีอิทธิกุล</span>
          <button onClick={onClose} style={{padding:"8px 20px",fontSize:14,fontWeight:700,borderRadius:10,background:"#7c3aed",color:"white",border:"none",cursor:"pointer",fontFamily:FONT}}>ปิด</button>
        </div>
      </div>
    </div>
  );
}

// ── CpapCriteriaBtn — ปุ่มเล็กๆ ใช้ซ้ำได้ทุกที่ ────────────────────────────
function CpapCriteriaBtn({ style }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={()=>setOpen(true)}
        style={{display:"flex",alignItems:"center",gap:5,padding:"5px 11px",fontSize:13,fontWeight:600,borderRadius:20,border:"1.5px solid #a78bfa",background:"#ede9fe",color:"#7c3aed",cursor:"pointer",fontFamily:FONT,whiteSpace:"nowrap",...style}}>
        <i className="ti ti-file-certificate" style={{fontSize:14}}></i>
        เงื่อนไข CPAP
      </button>
      {open && <CpapCriteriaModal onClose={()=>setOpen(false)} />}
    </>
  );
}

// ── Sleep Report Modal ────────────────────────────────────────────────────────
const AHI_LEVELS = [
  { key:"normal",        label:"Normal",                        desc:"Less than 5 events per hour",                    color:"#059669", bg:"#d1fae5", range:"AHI < 5"   },
  { key:"mild",          label:"Mild Sleep Apnea",              desc:"5 to 14 events per hour",                        color:"#d97706", bg:"#fef9c3", range:"AHI 5–14"  },
  { key:"mild_comorbid", label:"Mild Sleep Apnea with HTN, CAD, Stroke", desc:"5 to 14 events per hour with comorbidities", color:"#ea580c", bg:"#ffedd5", range:"AHI 5–14"  },
  { key:"moderate",      label:"Moderate Sleep Apnea",          desc:"15 to 29 events per hour",                       color:"#dc2626", bg:"#fee2e2", range:"AHI 15–29" },
  { key:"severe",        label:"Severe Sleep Apnea",            desc:"30 or more events per hour",                     color:"#7c3aed", bg:"#ede9fe", range:"AHI ≥ 30"  },
];
const POSITIONS = ["Supine","Non-supine","ทุกท่า"];
const RECOMMENDATIONS = [
  "แนะนำ CPAP Therapy","แนะนำ BiPAP Therapy","แนะนำปรับพฤติกรรม",
  "แนะนำลดน้ำหนัก","แนะนำผ่าตัด","ไม่จำเป็นต้องรักษา","ติดตามอาการ",
];

// ── รายชื่อแพทย์อ่านผล ───────────────────────────────────────────────────────
const INIT_DOCTORS = [
  { id:"d1", name:"Sippanont Samchai, M.D.",       license:"ว. 27147" },
  { id:"d2", name:"Vipada Tirachaimongkol, M.D.",  license:"ว. 55648" },
  { id:"d3", name:"Sasikarn Poomkonsarn, M.D.",    license:"ว. 39115" },
  { id:"d4", name:"Phurin Sujirakul, M.D.",        license:"ว. 37354" },
].map(d=>({ nameTh:"", specialty:"", affiliation:"", phone:"", email:"", photo:"", note:"", active:true, fees:{}, ...d }));
// รายชื่อแพทย์ที่ใช้งานอยู่ (App จะอัปเดตค่านี้ทุกครั้งที่แก้ที่เมนู "จัดการข้อมูลแพทย์")
const DOCTORS = INIT_DOCTORS.filter(d=>d.active);
// ค่าอ่านผลต่อ case: ใช้ค่าที่ตั้งไว้ของแพทย์รายนั้นตามสิทธิ์ ถ้าไม่ตั้งใช้ค่ามาตรฐาน
let DOCTORS_ALL = INIT_DOCTORS;
function feeFor(doctorFull, paymentType) {
  const base = READING_FEES[paymentType] || 1500;
  const nm = (doctorFull||"").split(" ว. ")[0].trim();
  const d = DOCTORS_ALL.find(x=>x.name===nm);
  const v = d?.fees?.[paymentType];
  return (v!==undefined && v!=="" && !isNaN(Number(v))) ? Number(v) : base;
}

const BLANK_REPORT = {
  ahiLevel:"", ahi:"", doctorName:"", notes:"",
  pdfFileName:"", pdfDataUrl:"", sharedWithHosps:[],
};

// ── Sleep Report Modal — Admin fills AHI + PDF, Hospital sees AHI + opens PDF ─
function SleepReportModal({ appt, hosp, hospitals=[], onClose, onSave }) {
  const saved = appt.sleepReport || {};
  const [ahiLevel,        setAhiLevel]        = useState(saved.ahiLevel        || "");
  const [ahi,             setAhi]              = useState(saved.ahi             || "");
  const [doctorName,      setDoctorName]       = useState(saved.doctorName      || "");
  const [reportDate,      setReportDate]        = useState(saved.reportDate      || new Date().toISOString().split("T")[0]);

  // คำนวณค่าอ่านผลอัตโนมัติจากสิทธิ์การรักษา (ใช้ module-level READING_FEES)
  const readingFee   = feeFor(doctorName, appt.paymentType);
  const [notes,           setNotes]            = useState(saved.notes           || "");
  const [pdfFileName,     setPdfFileName]      = useState(saved.pdfFileName     || "");
  const [pdfDataUrl,      setPdfDataUrl]       = useState(saved.pdfDataUrl      || "");
  const [sharedWithHosps, setSharedWithHosps]  = useState(saved.sharedWithHosps|| []);
  const [pdfLoading,      setPdfLoading]       = useState(false);
  const [pdfError,        setPdfError]         = useState("");

  const toggleHosp = id => setSharedWithHosps(p =>
    p.includes(id) ? p.filter(x=>x!==id) : [...p, id]
  );

  const handlePdfUpload = e => {
    const file = e.target.files?.[0];
    if(!file) return;
    if(file.type !== "application/pdf") { setPdfError("กรุณาเลือกไฟล์ .pdf เท่านั้น"); return; }
    setPdfLoading(true); setPdfError("");
    const reader = new FileReader();
    reader.onload = ev => { setPdfDataUrl(ev.target.result); setPdfFileName(file.name); setPdfLoading(false); };
    reader.onerror = () => { setPdfError("อ่านไฟล์ไม่สำเร็จ"); setPdfLoading(false); };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const openPdf = () => openPdfUrl(pdfDataUrl, pdfFileName||"Sleep_Report.pdf");

  const saveAndClose = () => {
    onSave({ ahiLevel, ahi, doctorName, reportDate, readingFee, notes, pdfFileName, pdfDataUrl, sharedWithHosps });
    onClose();
  };

  const lvl = AHI_LEVELS.find(l=>l.key===ahiLevel);
  const IS2 = { width:"100%", padding:"10px 13px", fontSize:14, border:"1.5px solid #e2e8f0", borderRadius:10, outline:"none", background:"#ffffff", color:"#111827", fontFamily:FONT, boxSizing:"border-box" };

  return (
    <div onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}
      style={{ position:"fixed", inset:0, zIndex:9999,
        background:"rgba(5,15,50,0.88)",
        backdropFilter:"blur(8px)",
        WebkitBackdropFilter:"blur(8px)",
        display:"flex", alignItems:"center", justifyContent:"center", padding:12, fontFamily:FONT }}>
      <div style={{ width:"100%", maxWidth:560, maxHeight:"92vh", background:"#ffffff", borderRadius:20, overflow:"hidden", display:"flex", flexDirection:"column", boxShadow:"0 40px 100px rgba(0,0,0,.6)" }}>

        {/* Header */}
        <div style={{ padding:"16px 20px", background:"linear-gradient(135deg,#0c1445,#1d4ed8)", display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:800, color:"white" }}>Sleep Test Report</div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,.65)", marginTop:2 }}>{appt.name} · HN {appt.hn} · {hosp?.name}</div>
          </div>
          <button onClick={onClose} style={{ width:30,height:30,borderRadius:8,background:"rgba(255,255,255,.15)",border:"none",color:"white",cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1 }}>×</button>
        </div>

        {/* Body */}
        <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"18px 20px", display:"flex", flexDirection:"column", gap:18, background:"#ffffff" }}>

          {/* AHI Level selector */}
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:"#111827", marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-activity" style={{ fontSize:15, color:T.blue }}></i>
              AHI Level — ระดับความรุนแรง
              <CpapCriteriaBtn style={{marginLeft:"auto"}} />
              {lvl && <span style={{ marginLeft:"auto", fontSize:13, padding:"2px 10px", borderRadius:10, background:lvl.color, color:"white", fontWeight:600 }}>เลือกแล้ว: {lvl.label}</span>}
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {AHI_LEVELS.map(lv=>{
                const on = ahiLevel===lv.key;
                return (
                  <div key={lv.key} onClick={()=>setAhiLevel(lv.key)}
                    style={{ display:"flex", alignItems:"center", gap:12, padding:"11px 14px", borderRadius:11, cursor:"pointer",
                      border: on ? `2px solid ${lv.color}` : "1.5px solid #e5e7eb",
                      background: on ? lv.bg : "#ffffff", transition:"all .1s" }}>
                    <div style={{ width:16, height:16, borderRadius:"50%", background:on?lv.color:"#d1d5db", flexShrink:0, border:`2px solid ${on?lv.color:"#e5e7eb"}`, transition:"all .1s" }}/>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:14, fontWeight:on?700:500, color:on?lv.color:"#111827" }}>{lv.label}</div>
                      <div style={{ fontSize:13, color:on?lv.color:"#6b7280", marginTop:1 }}>{lv.desc}</div>
                    </div>
                    <span style={{ fontSize:13, padding:"2px 9px", borderRadius:8, background:on?lv.color:"#f3f4f6", color:on?"white":"#6b7280", fontWeight:600, flexShrink:0 }}>{lv.range}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AHI value + Doctor */}
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:6, textTransform:"uppercase", letterSpacing:".05em" }}>ค่า AHI (events/hr)</div>
              <input type="number" value={ahi} onChange={e=>setAhi(e.target.value)} placeholder="เช่น 38.8"
                style={{ ...IS2, fontSize:20, fontWeight:800, color:"#111827", maxWidth:200 }}
                onFocus={e=>e.target.style.borderColor=T.blue} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
            </div>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:8, textTransform:"uppercase", letterSpacing:".05em" }}>แพทย์ผู้อ่านผล</div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {DOCTORS.map(d=>{
                  const on = doctorName===`${d.name} ${d.license}`;
                  return (
                    <div key={d.name} onClick={()=>setDoctorName(on?"":`${d.name} ${d.license}`)}
                      style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:10, cursor:"pointer", border:on?`2px solid ${T.blue}`:"1.5px solid #e2e8f0", background:on?"#eff6ff":"#f9fafb", transition:"all .1s" }}>
                      <div style={{ width:32, height:32, borderRadius:"50%", background:on?T.blue:"#e2e8f0", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all .1s" }}>
                        <i className="ti ti-stethoscope" style={{ fontSize:16, color:on?"white":"#9ca3af" }}></i>
                      </div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14, fontWeight:on?700:500, color:on?T.blue:"#111827" }}>{d.name}</div>
                        <div style={{ fontSize:13, color:on?"#7c3aed":"#6b7280", marginTop:1 }}>{d.license}</div>
                      </div>
                      {on && <i className="ti ti-check-circle" style={{ fontSize:18, color:T.blue, flexShrink:0 }}></i>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:6, textTransform:"uppercase", letterSpacing:".05em" }}>📅 วันที่อ่านผล</div>
              <input type="date" value={reportDate} onChange={e=>setReportDate(e.target.value)}
                style={{ ...IS2 }}
                onFocus={e=>e.target.style.borderColor=T.blue} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
            </div>
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:6, textTransform:"uppercase", letterSpacing:".05em" }}>💰 ค่าอ่านผล (สิทธิ์: {appt.paymentType==="social_security"?"ประกันสังคม":appt.paymentType==="civil_servant"?"กรมบัญชีกลาง":appt.paymentType==="self_pay"?"เงินสด/ประกัน":appt.paymentType==="state_enterprise"?"รัฐวิสาหกิจ":"อื่นๆ"})</div>
              <div style={{ padding:"10px 14px", borderRadius:10, background:readingFee>=2000?"#f0fdf4":"#eff6ff", border:`1.5px solid ${readingFee>=2000?"#86efac":"#bfdbfe"}` }}>
                <span style={{ fontSize:20, fontWeight:800, color:readingFee>=2000?"#059669":"#6d28d9" }}>{readingFee.toLocaleString()}</span>
                <span style={{ fontSize:14, color:readingFee>=2000?"#059669":"#6d28d9", marginLeft:4 }}>บาท/case</span>
              </div>
            </div>
          </div>
          <div>
            <div style={{ fontSize:13, fontWeight:700, color:"#374151", marginBottom:6, textTransform:"uppercase", letterSpacing:".05em" }}>หมายเหตุสำหรับ รพ.</div>
            <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2}
              placeholder="เช่น CPAP 9 cmH₂O, แนะนำลดน้ำหนัก..."
              style={{ ...IS2, resize:"vertical" }}
              onFocus={e=>e.target.style.borderColor=T.blue} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
          </div>

          {/* PDF Upload */}
          <div>
            <div style={{ fontSize:13, fontWeight:700, color:"#0f172a", marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-file-type-pdf" style={{ fontSize:17, color:"#dc2626" }}></i>
              แนบไฟล์ PDF รายงาน
              <span style={{ fontSize:12, color:"#94a3b8", fontWeight:400 }}>(รพ. จะเปิดและปริ้นท์จากไฟล์นี้)</span>
            </div>
            {pdfDataUrl ? (
              <div style={{ padding:"14px 16px", background:"#f0fdf4", borderRadius:12, border:"1.5px solid #86efac", display:"flex", alignItems:"center", gap:12 }}>
                <i className="ti ti-file-check" style={{ fontSize:28, color:"#059669", flexShrink:0 }}></i>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:14, fontWeight:700, color:"#166534", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{pdfFileName}</div>
                  <div style={{ fontSize:13, color:"#059669", marginTop:2 }}>แนบไฟล์แล้ว ✓  รพ. สามารถเปิดและปริ้นท์ได้</div>
                </div>
                <div style={{ display:"flex", gap:6, flexShrink:0 }}>
                  <button onClick={openPdf} style={{ padding:"7px 13px", fontSize:13, fontWeight:700, borderRadius:8, background:"#059669", color:"white", border:"none", cursor:"pointer" }}>
                    <i className="ti ti-external-link" style={{ marginRight:4, fontSize:13 }}></i>เปิดดู
                  </button>
                  <button onClick={()=>{ setPdfDataUrl(""); setPdfFileName(""); }} style={{ padding:"7px 11px", fontSize:13, borderRadius:8, border:"1px solid #86efac", background:"white", color:"#dc2626", cursor:"pointer" }}>ลบ</button>
                </div>
              </div>
            ) : (
              <label style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8, padding:"24px", borderRadius:12,
                border: pdfLoading ? "2px dashed #93c5fd" : "2px dashed #cbd5e1",
                background: pdfLoading ? "#eff6ff" : "#f8fafc", cursor:"pointer", transition:"all .15s" }}>
                {pdfLoading
                  ? <><i className="ti ti-loader-2" style={{ fontSize:32, color:T.blue }}></i><div style={{ fontSize:14, color:T.blue, fontWeight:600 }}>กำลังอ่านไฟล์...</div></>
                  : <><i className="ti ti-upload" style={{ fontSize:32, color:"#94a3b8" }}></i>
                     <div style={{ fontSize:14, fontWeight:600, color:"#475569" }}>คลิกเพื่อเลือกไฟล์ PDF</div>
                     <div style={{ fontSize:13, color:"#94a3b8" }}>รองรับ .pdf เท่านั้น (ไฟล์จะเก็บในระบบ)</div></>
                }
                <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} style={{ display:"none" }}/>
              </label>
            )}
            {pdfError && <div style={{ marginTop:6, fontSize:14, color:"#dc2626", display:"flex", alignItems:"center", gap:5 }}><i className="ti ti-alert-circle" style={{ fontSize:14 }}></i>{pdfError}</div>}
          </div>

          {/* Hospital visibility */}
          {hospitals.length>0 && (
            <div>
              <div style={{ fontSize:13, fontWeight:700, color:"#0f172a", marginBottom:10, display:"flex", alignItems:"center", gap:6 }}>
                <i className="ti ti-building-hospital" style={{ fontSize:15, color:T.blue }}></i>
                เลือก รพ. ที่เห็นรายงานนี้ได้
                <button onClick={()=>setSharedWithHosps(hospitals.map(h=>h.id))} style={{ marginLeft:"auto", fontSize:12, padding:"2px 9px", borderRadius:7, border:`0.5px solid ${T.line}`, background:T.card, color:T.blue, cursor:"pointer" }}>ทั้งหมด</button>
                <button onClick={()=>setSharedWithHosps([])} style={{ fontSize:12, padding:"2px 9px", borderRadius:7, border:`0.5px solid ${T.line}`, background:T.card, color:T.muted, cursor:"pointer" }}>ยกเลิก</button>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
                {hospitals.map(h=>{
                  const on = sharedWithHosps.includes(h.id);
                  const c = hc(h.id, hospitals);
                  return (
                    <div key={h.id} onClick={()=>toggleHosp(h.id)}
                      style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 11px", borderRadius:9, cursor:"pointer",
                        border: on ? `1.5px solid ${c.dot}` : "0.5px solid #e2e8f0",
                        background: on ? c.bg : "#f8fafc", transition:"all .1s" }}>
                      <div style={{ width:18,height:18,borderRadius:5,border:on?`2px solid ${c.dot}`:"1.5px solid #cbd5e1",background:on?c.dot:"white",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                        {on && <i className="ti ti-check" style={{ fontSize:12, color:"white" }}></i>}
                      </div>
                      <span style={{ fontSize:14, fontWeight:on?700:400, color:on?c.text:"#475569", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{h.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding:"12px 20px", borderTop:"1px solid #e2e8f0", display:"flex", gap:8, background:"#f8fafc", flexShrink:0 }}>
          <button onClick={saveAndClose} disabled={!ahiLevel}
            style={{ flex:1, padding:"11px", fontSize:14, fontWeight:700, borderRadius:10, background:ahiLevel?T.blue:"#e2e8f0", color:ahiLevel?"white":"#94a3b8", border:"none", cursor:ahiLevel?"pointer":"not-allowed", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
            <i className="ti ti-device-floppy" style={{ fontSize:16 }}></i> บันทึก Report
          </button>
          {pdfDataUrl && (
            <button onClick={openPdf}
              style={{ padding:"11px 16px", fontSize:14, fontWeight:700, borderRadius:10, background:"#dc2626", color:"white", border:"none", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-printer" style={{ fontSize:15 }}></i> Print PDF
            </button>
          )}
          <button onClick={onClose} style={{ padding:"11px 14px", fontSize:14, borderRadius:10, background:"transparent", color:T.muted, border:"1px solid #e2e8f0", cursor:"pointer", fontFamily:FONT }}>ปิด</button>
        </div>
      </div>
    </div>
  );
}

// sub-components (ยังใช้อยู่บางส่วน)
const IS = { width:"100%", padding:"9px 12px", fontSize:14, border:"1.5px solid #e2e8f0", borderRadius:10, outline:"none", background:"white", color:"#0f172a", fontFamily:"inherit", boxSizing:"border-box" };
function Section({ title, icon, children }) {
  return (
    <div style={{ background:"#f8fafc", borderRadius:14, border:"1px solid #e2e8f0", overflow:"hidden" }}>
      <div style={{ padding:"11px 16px", background:"#f1f5f9", borderBottom:"1px solid #e2e8f0", display:"flex", alignItems:"center", gap:8 }}>
        <i className={`ti ${icon}`} style={{ fontSize:16, color:T.blue }}></i>
        <span style={{ fontSize:14, fontWeight:700, color:T.navy }}>{title}</span>
      </div>
      <div style={{ padding:"14px 16px" }}>{children}</div>
    </div>
  );
}
function Grid2({ children }) { return <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>{children}</div>; }
function Grid3({ children }) { return <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12 }}>{children}</div>; }
function Field({ label, children, full }) { return <div style={{ gridColumn:full?"1/-1":"auto" }}><label style={{ fontSize:13, fontWeight:600, color:T.muted, display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:".04em" }}>{label}</label>{children}</div>; }
function NumInput({ value, onChange, unit }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
      <input type="number" value={value} onChange={e=>onChange(e.target.value)} style={{ ...IS, flex:1 }}/>
      {unit && <span style={{ fontSize:13, color:T.faint, whiteSpace:"nowrap" }}>{unit}</span>}
    </div>
  );
}

// ── Patient Journey ───────────────────────────────────────────────────────────
// apptType: "sleep_test" | "cpap_trial"
// journeyStatus (for sleep_test): "scheduled" → "tested" → "waiting_result" → "result_ready" → "consulted"
// journeyStatus (for cpap_trial): "scheduled" → "trialed" → "received_device"

const JOURNEY_SLEEP = [
  { key:"scheduled",      label:"รอตรวจ",            icon:"ti-calendar-event", color:"#7c3aed", bg:"#dbeafe" },
  { key:"tested",         label:"ตรวจแล้ว",           icon:"ti-activity",       color:"#7c3aed", bg:"#ede9fe" },
  { key:"waiting_result", label:"รอแพทย์อ่านผล",     icon:"ti-clock",          color:"#d97706", bg:"#fef9c3" },
  { key:"result_ready",   label:"ผลออกแล้ว",          icon:"ti-file-check",     color:"#059669", bg:"#d1fae5" },
  { key:"consulted",      label:"ฟังผลแล้ว",           icon:"ti-check-circle",   color:"#166534", bg:"#dcfce7" },
];

const JOURNEY_CPAP = [
  { key:"scheduled",      label:"รอทดลอง",            icon:"ti-calendar-event", color:"#7c3aed", bg:"#dbeafe" },
  { key:"trialed",        label:"ทดลองแล้ว",           icon:"ti-device-heart-monitor", color:"#7c3aed", bg:"#ede9fe" },
  { key:"received_device",label:"รับเครื่องแล้ว",     icon:"ti-check-circle",   color:"#059669", bg:"#d1fae5" },
];

const APPT_TYPE_LABEL = { sleep_test:"Sleep Test", cpap_trial:"ทดลอง CPAP" };
const APPT_TYPE_COLOR = {
  sleep_test:  { color:"#1e40af", bg:"#dbeafe", dot:"#3b82f6" },
  cpap_trial:  { color:"#5b21b6", bg:"#ede9fe", dot:"#8b5cf6" },
};

function journeySteps(apptType) {
  return apptType==="cpap_trial" ? JOURNEY_CPAP : JOURNEY_SLEEP;
}
function currentStep(apptType, journeyStatus) {
  const steps = journeySteps(apptType);
  return steps.find(s=>s.key===journeyStatus) || steps[0];
}

// ── คะแนนคัดกรอง STOP-Bang / Epworth (ESS) ────────────────────────────────────
const toScore = (v,max) => { if(v===""||v==null) return null; const n=Math.round(Number(v)); return isNaN(n)?null:Math.max(0,Math.min(max,n)); };
const toEss = (v) => (v==="NA"||v==="N/A") ? "NA" : toScore(v,24);
const stopBangInfo = (n) => n==null?null : n>=5?{label:"เสี่ยงสูง",bg:"#fef2f2",color:"#991b1b",border:"#fecaca"} : n>=3?{label:"เสี่ยงปานกลาง",bg:"#fff7ed",color:"#9a3412",border:"#fed7aa"} : {label:"เสี่ยงต่ำ",bg:"#f0fdf4",color:"#166534",border:"#bbf7d0"};
const essInfo = (n) => n==null?null : n>=16?{label:"ง่วงมาก",bg:"#fef2f2",color:"#991b1b",border:"#fecaca"} : n>=13?{label:"ง่วงปานกลาง",bg:"#fff7ed",color:"#9a3412",border:"#fed7aa"} : n>=11?{label:"ง่วงเล็กน้อย",bg:"#fefce8",color:"#854d0e",border:"#fde68a"} : {label:"ปกติ",bg:"#f0fdf4",color:"#166534",border:"#bbf7d0"};

function ScreeningInputs({ stopBang, ess, onChange }) {
  const sb = stopBangInfo(toScore(stopBang,8));
  const es = essInfo(toScore(ess==='NA'?null:ess,24));
  const box = { width:"100%", padding:"7px 10px", fontSize:14, border:"0.5px solid #e2e8f0", borderRadius:8, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const hint = (i) => i && <span style={{ fontSize:12, padding:"1px 7px", borderRadius:8, background:i.bg, color:i.color, border:`0.5px solid ${i.border}`, fontWeight:700, marginLeft:6 }}>{i.label}</span>;
  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, gridColumn:"1/-1" }}>
      <div>
        <div style={{ fontSize:13, fontWeight:600, color:T.navy, marginBottom:4, display:"flex", alignItems:"center" }}>
          <i className="ti ti-clipboard-heart" style={{ fontSize:14, marginRight:5, color:"#7c3aed" }}></i>STOP-Bang (0–8){hint(sb)}
        </div>
        <input type="number" inputMode="numeric" min={0} max={8} value={stopBang??""} placeholder="คะแนน 0–8"
          onChange={e=>onChange("stopBang", e.target.value==="" ? "" : String(toScore(e.target.value,8)))} style={box} />
      </div>
      <div>
        <div style={{ fontSize:13, fontWeight:600, color:T.navy, marginBottom:4, display:"flex", alignItems:"center", flexWrap:"wrap" }}>
          <i className="ti ti-zzz" style={{ fontSize:14, marginRight:5, color:"#0369a1" }}></i>
          <a href="https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod2/epworth-P.pdf" target="_blank" rel="noreferrer" style={{ color:T.navy, textDecoration:"underline dotted" }}>Epworth (ESS)</a>&nbsp;(0–24){hint(es)}
        </div>
        <div style={{ display:"flex", gap:6 }}>
          <input type="number" inputMode="numeric" min={0} max={24} value={ess==="NA"?"":(ess??"")} placeholder={ess==="NA"?"N/A":"คะแนน 0–24"} disabled={ess==="NA"}
            onChange={e=>onChange("ess", e.target.value==="" ? "" : String(toScore(e.target.value,24)))} style={{ ...box, background:ess==="NA"?"#f1f5f9":"white", flex:1, minWidth:0 }} />
          <button type="button" onClick={()=>onChange("ess", ess==="NA"?"":"NA")}
            style={{ padding:"0 12px", borderRadius:8, cursor:"pointer", fontSize:14, fontWeight:700, fontFamily:FONT, border:ess==="NA"?"1.5px solid #64748b":"0.5px solid #e2e8f0", background:ess==="NA"?"#e2e8f0":"white", color:ess==="NA"?"#334155":"#64748b" }}>N/A</button>
        </div>
      </div>
    </div>
  );
}

function ScreeningBadges({ stopBang, ess }) {
  const sbN = toScore(stopBang,8), esN = ess==="NA"?null:toScore(ess,24);
  const sb = stopBangInfo(sbN), es = essInfo(esN);
  if(!sb && !es) return null;
  const chip = (i, txt, icon) => (
    <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:i.bg, color:i.color, border:`0.5px solid ${i.border}`, fontWeight:700, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
      <i className={`ti ${icon}`} style={{ fontSize:12 }}></i>{txt}
    </span>
  );
  return (
    <>
      {sb && chip(sb, `STOP-Bang ${sbN}/8`, "ti-clipboard-heart")}
      {es && chip(es, `ESS ${esN}/24`, "ti-zzz")}
    </>
  );
}

function JourneyBadge({ apptType, journeyStatus, sleepTestType, paymentType, sleepMed, stopBang, ess }) {
  const step = currentStep(apptType||"sleep_test", journeyStatus||"scheduled");
  const tc2  = APPT_TYPE_COLOR[apptType||"sleep_test"];
  const pt   = PAYMENT_TYPES.find(p=>p.key===paymentType);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:5, flexWrap:"wrap" }}>
      <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:tc2.bg, color:tc2.color, fontWeight:700, flexShrink:0 }}>
        {APPT_TYPE_LABEL[apptType||"sleep_test"]}
      </span>
      {apptType==="sleep_test" && sleepTestType && (
        <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:sleepTestType==="split_night"?"#ede9fe":"#dbeafe", color:sleepTestType==="split_night"?"#5b21b6":"#1e40af", fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
          <i className={`ti ${sleepTestType==="split_night"?"ti-moon-stars":"ti-moon"}`} style={{ fontSize:12 }}></i>
          {sleepTestType==="split_night"?"Split Night":"Full Night"}
        </span>
      )}
      {sleepMed===true && (
        <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:"#fef9c3", color:"#854d0e", fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
          <i className="ti ti-pill" style={{ fontSize:12 }}></i>
          ยานอนหลับ
        </span>
      )}
      {sleepMed===false && (
        <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:"#f0fdf4", color:"#166534", fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
          <i className="ti ti-pill-off" style={{ fontSize:12 }}></i>
          ไม่ใช้ยา
        </span>
      )}
      <ScreeningBadges stopBang={stopBang} ess={ess} />
      {pt && (
        <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:pt.bg, color:pt.color, fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
          {pt.fastResult && <i className="ti ti-bolt" style={{ fontSize:12 }}></i>}
          {pt.short}
        </span>
      )}
      {pt?.fastResult && (
        <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:"#fef9c3", color:"#92400e", fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:3 }}>
          <i className="ti ti-clock" style={{ fontSize:12 }}></i>
          ผลออก 14 วัน
        </span>
      )}
      <span style={{ fontSize:12, padding:"2px 8px", borderRadius:8, background:step.bg, color:step.color, fontWeight:600, flexShrink:0, display:"flex", alignItems:"center", gap:4 }}>
        <i className={`ti ${step.icon}`} style={{ fontSize:13 }}></i>{step.label}
      </span>
    </div>
  );
}

// ── CPAP Trial Read-Only View (สำหรับ รพ. — ดูได้ แก้ไขไม่ได้) ──────────────
function CpapTrialReadOnly({ appt, allAppointments=[] }) {
  const trials   = (appt.cpapTrials||[]).filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
  const purchase = appt.cpapPurchase||{};
  const openPdf = url => openPdfUrl(url);

  // ค้น Sleep Report จาก Sleep Test appointment ของ HN เดียวกัน
  const sleepRpt = allAppointments.find(x=>x.hn===appt.hn&&x.apptType==="sleep_test"&&x.status!=="cancelled"&&x.sleepReport?.pdfDataUrl)?.sleepReport;

  // PDF sources ที่มี
  const sleepPdfUrl  = sleepRpt?.pdfDataUrl || purchase.sleepReportPdfUrl;
  const trialPdfUrl  = purchase.trialPdfDataUrl;

  return (
    <div style={{ padding:"8px 12px 10px", display:"flex", flexDirection:"column", gap:8 }}>

      {/* ── Print buttons สำหรับพยาบาล ── */}
      {(sleepPdfUrl||trialPdfUrl) && (
        <div style={{ display:"flex", gap:7, flexWrap:"wrap" }}>
          {sleepPdfUrl && (
            <button onClick={()=>openPdf(sleepPdfUrl)}
              style={{ display:"flex",alignItems:"center",gap:5,padding:"7px 14px",fontSize:13,fontWeight:700,borderRadius:10,background:"#6d28d9",color:"white",border:"none",cursor:"pointer",fontFamily:FONT }}>
              <i className="ti ti-printer" style={{fontSize:14}}></i>🩺 Print Sleep Report
            </button>
          )}
          {trialPdfUrl && (
            <button onClick={()=>openPdf(trialPdfUrl)}
              style={{ display:"flex",alignItems:"center",gap:5,padding:"7px 14px",fontSize:13,fontWeight:700,borderRadius:10,background:"#059669",color:"white",border:"none",cursor:"pointer",fontFamily:FONT }}>
              <i className="ti ti-printer" style={{fontSize:14}}></i>📊 Print Trial Report
            </button>
          )}
        </div>
      )}

      {/* ── CPAP status badges ── */}
      {(trials.length>0||purchase.model) ? (
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, alignItems:"center" }}>
          {trials.map((tr,i)=>(
            <div key={tr.id||i} style={{ display:"flex",alignItems:"center",gap:5 }}>
              <span style={{ padding:"4px 11px",borderRadius:20,background:"#ede9fe",border:"1px solid #a78bfa",fontSize:13,fontWeight:700,color:"#7c3aed",display:"flex",alignItems:"center",gap:4 }}>
                <i className="ti ti-device-heart-monitor" style={{fontSize:13}}></i>ทดลอง: {tr.model}
              </span>
              {tr.pdfDataUrl && (
                <button onClick={()=>openPdf(tr.pdfDataUrl)}
                  style={{ padding:"3px 9px",fontSize:12,fontWeight:700,borderRadius:7,background:"#7c3aed",color:"white",border:"none",cursor:"pointer" }}>
                  PDF
                </button>
              )}
            </div>
          ))}
          {purchase.model && (
            <span style={{ padding:"4px 11px",borderRadius:20,background:"#d1fae5",border:"1px solid #6ee7b7",fontSize:13,fontWeight:700,color:"#059669",display:"flex",alignItems:"center",gap:4 }}>
              <i className="ti ti-check-circle" style={{fontSize:13}}></i>
              ซื้อแล้ว: {purchase.model}
              {purchase.price>0&&<span style={{fontSize:12,opacity:.8}}>· {purchase.price.toLocaleString()} ฿</span>}
            </span>
          )}
        </div>
      ) : (
        <div style={{ fontSize:13,color:T.faint,display:"flex",alignItems:"center",gap:5 }}>
          <i className="ti ti-clock" style={{fontSize:14}}></i>รอ Sales บันทึกข้อมูลเครื่องทดลอง
        </div>
      )}
    </div>
  );
}

// ── CPAP Trial Tracker ────────────────────────────────────────────────────────
function CpapTrialTracker({ appt, onUpdate, isAdmin=false, salesList=[] }) {
  const trials   = appt.cpapTrials   || [];
  const decision = appt.cpapDecision || "not_decided";
  const purchase = appt.cpapPurchase || {};

  const addTrial = () => {
    if(trials.length>=3) return;
    const newTrials = [...trials, { id:"tr"+Date.now(), model:"", trialDate:appt.date, returnDate:"", serialNo:"", dn:"", maskModel:"", maskSize:"", note:"" }];
    onUpdate({ cpapTrials:newTrials });
  };
  const updateTrial = (idx, field, val) => {
    const newTrials = trials.map((t,i)=>i===idx?{...t,[field]:val}:t);
    onUpdate({ cpapTrials:newTrials });
  };
  const removeTrial = (idx) => onUpdate({ cpapTrials:trials.filter((_,i)=>i!==idx) });

  const DECISIONS = [
    { key:"not_decided",          label:"ยังไม่ตัดสินใจ",   color:T.muted,   bg:T.surf    },
    { key:"trial",                label:"ทดลองเครื่องต่อ",  color:"#d97706", bg:"#fef9c3" },
    { key:"purchased_after_trial",label:"ซื้อหลังทดลอง",    color:"#059669", bg:"#d1fae5" },
    { key:"purchase_other",       label:"ซื้อกับบริษัทอื่น", color:"#c2410c", bg:"#ffedd5" },
  ];

  const IS3 = { width:"100%", padding:"6px 9px", fontSize:14, border:"0.5px solid #ddd6fe", borderRadius:8, outline:"none", background:"white", color:T.ink, boxSizing:"border-box" };

  return (
    <div style={{ borderTop:`0.5px solid ${T.line}`, padding:"12px 14px 14px", background:"#fafaff" }}>
      <div style={{ fontSize:13, fontWeight:700, color:"#5b21b6", marginBottom:10, ...R, gap:6 }}>
        <i className="ti ti-device-heart-monitor" style={{ fontSize:15 }}></i>
        บันทึกการทดลอง CPAP
        <CpapCriteriaBtn style={{marginLeft:"auto"}} />
      </div>

      {/* Trial entries */}
      {trials.map((tr,i)=>(
        <div key={tr.id} style={{ padding:"10px 12px", background:"white", borderRadius:11, border:"0.5px solid #ddd6fe", marginBottom:8 }}>
          {/* Row 1: รุ่น + ลบ */}
          <div style={{ ...R, gap:6, marginBottom:8 }}>
            <span style={{ fontSize:13, fontWeight:700, color:"#7c3aed", minWidth:52 }}>รุ่นที่ {i+1}</span>
            <select value={tr.model} onChange={e=>updateTrial(i,"model",e.target.value)} style={{ flex:1, ...IS3 }}>
              <option value="">— เลือกรุ่น CPAP/BiPAP —</option>
              {CPAP_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
            </select>
            <button onClick={()=>removeTrial(i)} style={{ width:26,height:26,border:"0.5px solid #fecaca",borderRadius:7,background:"#fef2f2",color:T.red,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0 }}>
              <i className="ti ti-x"></i>
            </button>
          </div>
          {/* Row 2: S/N + DN */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:8 }}>
            <div>
              <div style={{ fontSize:12,color:"#7c3aed",marginBottom:3,fontWeight:600 }}>Serial No.</div>
              <input value={tr.serialNo||""} onChange={e=>updateTrial(i,"serialNo",e.target.value)} placeholder="SN-XXXXXXXX"
                style={{ ...IS3, fontFamily:"monospace" }}/>
            </div>
            <div>
              <div style={{ fontSize:12,color:"#7c3aed",marginBottom:3,fontWeight:600 }}>DN (Delivery Note)</div>
              <input value={tr.dn||""} onChange={e=>updateTrial(i,"dn",e.target.value)} placeholder="DN-XXXX"
                style={{ ...IS3, fontFamily:"monospace" }}/>
            </div>
          </div>
          {/* Row 3: หน้ากาก + ขนาด */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr auto", gap:8, marginBottom:8 }}>
            <div>
              <div style={{ fontSize:12,color:"#7c3aed",marginBottom:3,fontWeight:600 }}>รุ่นหน้ากาก (Mask)</div>
              <select value={tr.maskModel||""} onChange={e=>updateTrial(i,"maskModel",e.target.value)} style={{ ...IS3 }}>
                <option value="">— เลือกรุ่น Mask —</option>
                {MASK_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <div style={{ fontSize:12,color:"#7c3aed",marginBottom:3,fontWeight:600 }}>ขนาด</div>
              <select value={tr.maskSize||""} onChange={e=>updateTrial(i,"maskSize",e.target.value)} style={{ ...IS3, minWidth:80 }}>
                <option value="">—</option>
                {MASK_SIZES.map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          {/* Row 4: วันที่เริ่ม + วันคืนเครื่อง + หมายเหตุ */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
            <div>
              <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>📅 วันที่เริ่มทดลอง</div>
              <input type="date" value={tr.trialDate} onChange={e=>updateTrial(i,"trialDate",e.target.value)} style={IS3}/>
            </div>
            <div>
              <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>📅 วันคืนเครื่อง</div>
              <input type="date" value={tr.returnDate||""} onChange={e=>updateTrial(i,"returnDate",e.target.value)} style={IS3}/>
            </div>
            <div>
              <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>หมายเหตุ / Pressure</div>
              <input value={tr.note} onChange={e=>updateTrial(i,"note",e.target.value)} placeholder="เช่น APAP 6-12 cmH₂O" style={IS3}/>
            </div>
          </div>
        </div>
      ))}

      {/* Add trial button */}
      {trials.length<3 && (
        <button onClick={addTrial} style={{ width:"100%", padding:"8px", fontSize:14, fontWeight:600, borderRadius:9, border:"1.5px dashed #a78bfa", background:"transparent", color:"#7c3aed", cursor:"pointer", marginBottom:12, fontFamily:FONT }}>
          <i className="ti ti-plus" style={{ marginRight:5 }}></i>
          เพิ่มรุ่นทดลอง {trials.length>0?`(${trials.length}/3)`:""}
        </button>
      )}

      {/* Decision */}
      <div style={{ fontSize:13, fontWeight:700, color:T.ink, marginBottom:8 }}>ผลการตัดสินใจ</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7, marginBottom:12 }}>
        {DECISIONS.map(d=>{
          const on=decision===d.key;
          return (
            <div key={d.key} onClick={()=>onUpdate({ cpapDecision:d.key })}
              style={{ padding:"9px 12px", borderRadius:10, cursor:"pointer", border:on?`2px solid ${d.color}`:`0.5px solid ${T.line}`, background:on?d.bg:T.card, transition:"all .12s",...R,gap:8 }}>
              <div style={{ width:10,height:10,borderRadius:"50%",background:on?d.color:"#cbd5e1",flexShrink:0 }}/>
              <span style={{ fontSize:14, fontWeight:on?700:400, color:on?d.color:T.muted }}>{d.label}</span>
            </div>
          );
        })}
      </div>

      {/* Purchase detail */}
      {(decision==="purchased_after_trial"||decision==="purchase_direct") && (
        <div style={{ padding:"12px 13px", background:"#f0fdf4", borderRadius:11, border:"1px solid #86efac", ...FL, gap:9 }}>
          <div style={{ fontSize:13, fontWeight:700, color:"#059669", ...R, gap:6 }}>
            <i className="ti ti-shopping-cart" style={{ fontSize:15 }}></i>ข้อมูลการซื้อเครื่อง
          </div>
          {/* Model */}
          <select value={purchase.model||""} onChange={e=>onUpdate({ cpapPurchase:{...purchase, model:e.target.value} })}
            style={{ padding:"8px 11px", fontSize:14, border:"1px solid #86efac", borderRadius:9, background:"white", color:T.ink }}>
            <option value="">— เลือกรุ่นที่ซื้อ —</option>
            {CPAP_MODELS.filter(m=>m!=="อื่นๆ").map(m=><option key={m} value={m}>{m}</option>)}
          </select>
          {/* Price + Commission */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            <div>
              <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>ราคาเครื่อง (บาท)</div>
              <input type="number" value={purchase.price||""} onChange={e=>onUpdate({ cpapPurchase:{...purchase, price:Number(e.target.value)} })}
                placeholder="เช่น 45000"
                style={{ width:"100%",padding:"7px 10px",fontSize:14,fontWeight:700,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:"#059669",boxSizing:"border-box" }} />
            </div>
            <div>
              <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>ค่าคอม % (Default 2%)</div>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <input type="number" value={purchase.commissionRate??2} onChange={e=>onUpdate({ cpapPurchase:{...purchase, commissionRate:Number(e.target.value)} })}
                  style={{ width:60,padding:"7px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:T.ink }} />
                <span style={{ fontSize:14, color:"#059669", fontWeight:700 }}>
                  = {((purchase.price||0)*(purchase.commissionRate??2)/100).toLocaleString()} บาท
                </span>
              </div>
            </div>
            <div>
              <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>วันที่ขาย</div>
              <input type="date" value={purchase.purchaseDate||""} onChange={e=>onUpdate({ cpapPurchase:{...purchase, purchaseDate:e.target.value} })}
                style={{ width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:T.ink,boxSizing:"border-box" }} />
            </div>
            {/* ค่าคอม + Sales — Admin only */}
            {isAdmin && <>
            <div>
              <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>ค่าคอม % (Admin)</div>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <input type="number" value={purchase.commissionRate??2} onChange={e=>onUpdate({ cpapPurchase:{...purchase, commissionRate:Number(e.target.value)} })}
                  style={{ width:60,padding:"7px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:T.ink }} />
                <span style={{ fontSize:14, color:"#059669", fontWeight:700 }}>
                  = {((purchase.price||0)*(purchase.commissionRate??2)/100).toLocaleString()} บาท
                </span>
              </div>
            </div>
            <div>
              <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>ชื่อ Sales (Admin)</div>
              <select value={purchase.salesPerson||""} onChange={e=>onUpdate({ cpapPurchase:{...purchase, salesPerson:e.target.value} })}
                style={{ width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,background:"white",color:T.ink,boxSizing:"border-box" }}>
                <option value="">— เลือกชื่อ Sales —</option>
                {(salesList.length>0?salesList:INIT_SALES).map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            </>}
          </div>
          <div>
            <div style={{ fontSize:12, color:"#059669", marginBottom:3 }}>หมายเหตุ</div>
            <input value={purchase.note||""} onChange={e=>onUpdate({ cpapPurchase:{...purchase, note:e.target.value} })} placeholder="Serial No., ประกัน, หมายเหตุ..."
              style={{ width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:T.ink,boxSizing:"border-box" }} />
          </div>
          {/* Summary — ราคา+คอม (Admin) หรือแค่ราคา (รพ.) */}
          {purchase.price>0 && (
            <div style={{ padding:"9px 12px", background:"#dcfce7", borderRadius:9, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ fontSize:13, color:"#166534" }}>ราคา {(purchase.price||0).toLocaleString()} บาท</span>
              {isAdmin && (
                <span style={{ fontSize:14, fontWeight:700, color:"#166534" }}>
                  ค่าคอม {((purchase.price||0)*(purchase.commissionRate??2)/100).toLocaleString()} บาท
                </span>
              )}
            </div>
          )}
          {/* Billing status */}
          <div>
            <div style={{ fontSize:12,color:"#059669",marginBottom:5,fontWeight:600 }}>สถานะใบแจ้งหนี้</div>
            <div style={{ display:"flex",gap:6 }}>
              {BILLING_STATUS.map(bs=>{
                const on=(purchase.billingStatus||"pending")===bs.key;
                return (
                  <div key={bs.key} onClick={()=>onUpdate({ cpapPurchase:{...purchase,billingStatus:bs.key} })}
                    style={{ flex:1,padding:"7px 10px",borderRadius:9,cursor:"pointer",border:on?`2px solid ${bs.color}`:`0.5px solid #86efac`,background:on?bs.bg:"white",textAlign:"center",transition:"all .12s" }}>
                    <span style={{ fontSize:13,fontWeight:on?700:400,color:on?bs.color:"#64748b" }}>{bs.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Journey Progress Panel ────────────────────────────────────────────────────
function JourneyPanel({ appt, canEdit, onUpdate, isAdmin=false, isTech=false, salesList=[], hasCpapBooked=false, allAppointments=[] }) {
  const canReport = isAdmin || isTech; // Tech กรอก Sleep Report ได้
  const [open, setOpen] = useState(false);
  const steps = journeySteps(appt.apptType||"sleep_test");
  const curIdx = steps.findIndex(s=>s.key===(appt.journeyStatus||"scheduled"));

  // Compute CPAP trial stage from data
  const today  = new Date().toISOString().split("T")[0];
  const cpapStatus = (() => {
    if(appt.apptType!=="cpap_trial") return null;
    const dec = appt.cpapDecision||"";
    if(["purchased_after_trial","purchase_direct"].includes(dec)) return "purchased";
    if(dec==="purchase_other") return "bought_other";
    if(dec==="trial_force") return "trialing";
    if(dec==="waiting_force") return "waiting";
    if(dec==="finished_trial") return "waiting_buy";
    const allTrials       = appt.cpapTrials||[];
    const trialsWithModel = allTrials.filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
    if(dec==="trial" || allTrials.length>0) {
      const allReturned = trialsWithModel.length>0 && trialsWithModel.every(t=>t.returnDate&&t.returnDate<=today);
      return allReturned ? "waiting_buy" : "trialing";
    }
    return "waiting";
  })();

  const CPAP_STAGES = [
    { key:"waiting",     label:"รอทดลอง",        color:"#d97706", bg:"#fef9c3", icon:"ti-clock"                  },
    { key:"trialing",    label:"กำลังทดลอง",      color:"#7c3aed", bg:"#ede9fe", icon:"ti-device-heart-monitor"   },
    { key:"waiting_buy", label:"รอซื้อเครื่อง",   color:"#1e40af", bg:"#dbeafe", icon:"ti-shopping-cart"          },
    { key:"purchased",   label:"ซื้อแล้ว",         color:"#059669", bg:"#d1fae5", icon:"ti-check-circle"          },
    { key:"bought_other",label:"ซื้อกับบริษัทอื่น", color:"#c2410c", bg:"#ffedd5", icon:"ti-building-store"        },
  ];
  const cpapStageIdx = cpapStatus ? CPAP_STAGES.findIndex(s=>s.key===cpapStatus) : 0;

  const canBookCpap = (appt.apptType||"sleep_test")==="sleep_test" && appt.journeyStatus==="consulted";

  // CPAP trial models being tested
  const activeTrials = (appt.cpapTrials||[]).filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");

  return (
    <div style={{ padding:"6px 11px 10px" }}>

      {/* ── Status row — badge เดียว ── */}
      <div style={{ display:"flex", alignItems:"center", gap:7, flexWrap:"wrap", marginBottom:6 }}>
        {/* Sleep Test current status */}
        {(appt.apptType||"sleep_test")==="sleep_test" && steps[curIdx] && (() => {
          const s = steps[curIdx];
          return (
            <span style={{ display:"flex",alignItems:"center",gap:5,padding:"4px 12px",borderRadius:20,background:s.bg||"#f1f5f9",border:`1.5px solid ${s.color}40`,fontSize:13,fontWeight:700,color:s.color }}>
              <i className={`ti ${s.icon}`} style={{ fontSize:13 }}></i>
              {s.label}
            </span>
          );
        })()}

        {/* CPAP overall stage badge — แค่อันเดียว ไม่แสดงรุ่น (รุ่นอยู่ใน CpapTrialReadOnly ข้างล่าง) */}
        {appt.apptType==="cpap_trial" && cpapStatus && (() => {
          const s = CPAP_STAGES[cpapStageIdx];
          return (
            <span style={{ display:"flex",alignItems:"center",gap:5,padding:"4px 12px",borderRadius:20,background:s.bg,border:`1.5px solid ${s.color}40`,fontSize:13,fontWeight:700,color:s.color }}>
              <i className={`ti ${s.icon}`} style={{ fontSize:13 }}></i>
              {s.label}
            </span>
          );
        })()}

        {/* Update status button */}
        {canEdit && (appt.apptType||"sleep_test")==="sleep_test" && (
          <button onClick={()=>setOpen(o=>!o)}
            style={{ marginLeft:"auto",fontSize:12,padding:"4px 10px",borderRadius:8,border:`0.5px solid ${open?T.blue:T.line}`,background:open?T.blueL:T.card,color:open?T.blue:T.muted,cursor:"pointer",fontFamily:FONT }}>
            {open?"ปิด":"อัปเดต Status"}
          </button>
        )}
      </div>

      {/* Status update dropdown */}
      {open && canEdit && (appt.apptType||"sleep_test")==="sleep_test" && (
        <div style={{ marginBottom:8, display:"flex", flexDirection:"column", gap:5 }}>
          {steps.map((s,i)=>{
            const done = i<=curIdx;
            return (
              <div key={s.key} onClick={()=>{ onUpdate({ journeyStatus:s.key }); setOpen(false); }}
                style={{ display:"flex",alignItems:"center",gap:9,padding:"8px 11px",borderRadius:10,cursor:"pointer",background:s.key===appt.journeyStatus?s.bg:T.card,border:`0.5px solid ${s.key===appt.journeyStatus?s.color:T.line}`,transition:"all .1s" }}>
                <div style={{ width:24,height:24,borderRadius:"50%",background:done?s.color:"#e2e8f0",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <i className={`ti ${s.icon}`} style={{ fontSize:13, color:done?"white":"#94a3b8" }}></i>
                </div>
                <span style={{ fontSize:14,fontWeight:s.key===appt.journeyStatus?700:400,color:s.key===appt.journeyStatus?s.color:T.ink }}>{s.label}</span>
                {s.key===appt.journeyStatus && <i className="ti ti-check" style={{ fontSize:14,color:s.color,marginLeft:"auto" }}></i>}
              </div>
            );
          })}
        </div>
      )}

      {/* Sleep Report section — Admin + Tech กรอกได้, รพ. ดูและ Print ได้ */}
      {(appt.apptType||"sleep_test")==="sleep_test" && (
        <div style={{ marginTop:8 }}>
          {canReport && (
            <div style={{ display:"flex", gap:7, alignItems:"center" }}>
              <button onClick={()=>onUpdate({ _openReport:true })}
                style={{ display:"flex",alignItems:"center",gap:6,padding:"8px 14px",fontSize:14,fontWeight:700,borderRadius:10,background:appt.sleepReport?.ahiLevel?"#059669":"#6d28d9",color:"white",border:"none",cursor:"pointer",fontFamily:FONT }}>
                <i className={`ti ${appt.sleepReport?.ahiLevel?"ti-edit":"ti-file-plus"}`} style={{ fontSize:15 }}></i>
                {appt.sleepReport?.ahiLevel ? "แก้ไข Sleep Report" : "กรอก Sleep Report"}
              </button>
              {appt.sleepReport?.ahiLevel && (
                <span style={{ fontSize:13,color:"#059669",fontWeight:500,display:"flex",alignItems:"center",gap:4 }}>
                  <i className="ti ti-check-circle" style={{ fontSize:14 }}></i>บันทึกแล้ว · {appt.sleepReport.doctorName||""}
                </span>
              )}
            </div>
          )}
          {/* รพ. — แสดงผลและปุ่ม Print ถ้ามี PDF หรือมีผล AHI */}
          {!canReport && (appt.sleepReport?.pdfDataUrl || appt.sleepReport?.ahiLevel) && (() => {
            const lv = AHI_LEVELS.find(l=>l.key===appt.sleepReport.ahiLevel);
            const rep = appt.sleepReport;
            const openPdf = () => openPdfUrl(rep.pdfDataUrl, rep.pdfFileName||"Sleep Report.pdf");
            return (
              <div style={{ padding:"12px 14px",background:lv?lv.bg:"#f1f5f9",borderRadius:12,border:`1.5px solid ${lv?lv.color:"#e2e8f0"}` }}>
                <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:rep.notes||rep.pdfDataUrl?10:0 }}>
                  <div style={{ width:36,height:36,borderRadius:"50%",background:lv?lv.color:"#64748b",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                    <i className="ti ti-activity" style={{ fontSize:18,color:"white" }}></i>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14,fontWeight:800,color:lv?lv.color:"#334155" }}>
                      {lv?.label||"ผลออกแล้ว"}
                    </div>
                    <div style={{ fontSize:13,color:lv?lv.color:"#64748b",marginTop:1 }}>
                      {rep.ahi ? `AHI = ${rep.ahi} events/hr` : lv?.desc||""}
                      {rep.doctorName ? ` · ${rep.doctorName}` : ""}
                    </div>
                  </div>
                  {rep.pdfDataUrl ? (
                    <button onClick={openPdf}
                      style={{ padding:"8px 14px",fontSize:14,fontWeight:700,borderRadius:9,background:"#dc2626",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6,flexShrink:0 }}>
                      <i className="ti ti-printer" style={{ fontSize:15 }}></i> Print PDF
                    </button>
                  ) : (
                    <span style={{ fontSize:12,color:"#94a3b8",padding:"6px 10px",borderRadius:8,border:"0.5px solid #e2e8f0",background:"white" }}>รอ PDF</span>
                  )}
                </div>
                {rep.notes && (
                  <div style={{ fontSize:14,color:lv?lv.color:"#475569",padding:"8px 10px",background:"rgba(255,255,255,.6)",borderRadius:8 }}>
                    <i className="ti ti-notes" style={{ marginRight:5,fontSize:13 }}></i>{rep.notes}
                  </div>
                )}
              </div>
            );
          })()}
          {!canReport && !appt.sleepReport?.pdfDataUrl && !appt.sleepReport?.ahiLevel && (
            <div style={{ padding:"9px 12px",background:"#f1f5f9",borderRadius:10,border:"0.5px solid #e2e8f0",display:"flex",alignItems:"center",gap:7 }}>
              <i className="ti ti-clock" style={{ fontSize:15,color:T.muted }}></i>
              <span style={{ fontSize:14,color:T.muted }}>รอผลการตรวจ — Tech / Admin กำลังดำเนินการ</span>
            </div>
          )}
        </div>
      )}

      {/* Book CPAP trial prompt */}
      {canBookCpap && (
        hasCpapBooked ? (
          <div style={{ marginTop:10,padding:"10px 12px",background:"#f0fdf4",border:"1px solid #86efac",borderRadius:11,display:"flex",alignItems:"center",gap:10 }}>
            <i className="ti ti-check-circle" style={{ fontSize:18,color:"#059669",flexShrink:0 }}></i>
            <div>
              <div style={{ fontSize:14,fontWeight:700,color:"#059669" }}>ส่งรายชื่อแล้ว</div>
              <div style={{ fontSize:13,color:"#059669",marginTop:1 }}>รอ Sales ติดต่อนัดทดลองเครื่อง</div>
            </div>
          </div>
        ) : (
          <div style={{ marginTop:10,padding:"10px 12px",background:"#f5f3ff",border:"1px solid #a78bfa",borderRadius:11,display:"flex",alignItems:"center",gap:10 }}>
            <i className="ti ti-device-heart-monitor" style={{ fontSize:20,color:"#7c3aed",flexShrink:0 }}></i>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14,fontWeight:700,color:"#5b21b6" }}>ฟังผลแล้ว — นัดทดลอง CPAP?</div>
              <div style={{ fontSize:13,color:"#7c3aed",marginTop:1 }}>สร้างนัดทดลองเครื่องให้ผู้ป่วยรายนี้</div>
            </div>
            <button onClick={()=>onUpdate({ _bookCpapTrial:true })}
              style={{ padding:"7px 13px",fontSize:13,fontWeight:700,borderRadius:9,background:"#7c3aed",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,flexShrink:0 }}>
              + นัดทดลอง
            </button>
          </div>
        )
      )}

      {/* CPAP Trial data — ซ่อนสำหรับ Tech (Tech ไม่ต้องเห็น) */}
      {appt.apptType==="cpap_trial" && !isTech && <CpapTrialReadOnly appt={appt} allAppointments={allAppointments} />}
    </div>
  );
}


// ── ModalShell — ป๊อปอัปสไตล์ใหม่ (หัวไอคอน + ปุ่ม × + ปุ่มหลักเต็มความกว้าง) ──────────────
function ModalShell({ icon="ti-file-text", title, subtitle, onClose, children, footer, maxWidth=520, danger=false }) {
  return (
    <div onClick={e=>{if(e.target===e.currentTarget)onClose&&onClose();}}
      style={{ position:"fixed", inset:0, zIndex:10000, background:"rgba(34,12,78,.55)", backdropFilter:"blur(6px)", display:"flex", alignItems:"center", justifyContent:"center", padding:14, fontFamily:FONT }}>
      <div style={{ width:"100%", maxWidth, maxHeight:"94vh", background:"#fff", borderRadius:18, overflow:"hidden", display:"flex", flexDirection:"column", boxShadow:"0 40px 90px -20px rgba(34,12,78,.55), 0 0 0 1px rgba(255,255,255,.4)" }}>
        <div style={{ padding:"15px 20px", display:"flex", alignItems:"center", gap:12, borderBottom:"1px solid #ede9fe", flexShrink:0 }}>
          <div style={{ width:38, height:38, borderRadius:11, background:danger?"#b91c1c":"linear-gradient(135deg,#4c1d95,#6d28d9)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, boxShadow:"0 6px 14px -4px rgba(76,29,149,.5)" }}>
            <i className={`ti ${icon}`} style={{ fontSize:19, color:"white" }}></i>
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:16, fontWeight:700, color:"#1e0b4a", letterSpacing:"-0.01em" }}>{title}</div>
            {subtitle && <div style={{ fontSize:12, color:"#64748b", marginTop:1 }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} style={{ width:30, height:30, borderRadius:9, background:"#f5f3ff", border:"none", color:"#6d28d9", cursor:"pointer", fontSize:18, display:"flex", alignItems:"center", justifyContent:"center" }}>×</button>
        </div>
        <div style={{ flex:1, minHeight:0, overflowY:"auto" }}>{children}</div>
        {footer && <div style={{ padding:"12px 20px 16px", borderTop:"1px solid #f1ecfb", display:"flex", gap:9, flexShrink:0, background:"#fcfbff" }}>{footer}</div>}
      </div>
    </div>
  );
}
const modalPrimaryBtn = { flex:2, padding:"12px", borderRadius:11, border:"none", background:"linear-gradient(135deg,#fb923c,#f97316)", color:"white", cursor:"pointer", fontSize:14, fontWeight:700, fontFamily:FONT, boxShadow:"0 8px 18px -6px rgba(249,115,22,.6)" };
const modalGhostBtn   = { flex:1, padding:"12px", borderRadius:11, border:"1px solid #e2e8f0", background:"white", color:"#64748b", cursor:"pointer", fontSize:14, fontFamily:FONT };

// ── Appointment Card (edit + reschedule + cancel) ─────────────────────────────
const CANCEL_REASONS = ["ผู้ป่วยติดธุระ","ผู้ป่วยไม่สบาย","ผู้ป่วยขอเลื่อน","รพ. ขอเลื่อน","อุปกรณ์ไม่พร้อม","อื่นๆ"];

// ── DeletePinModal — ยืนยัน PIN ก่อนลบ ─────────────────────────────────────────
function DeletePinModal({ name, userPin, onConfirm, onClose }) {
  const [pin, setPin]       = useState("");
  const [err, setErr]       = useState(false);
  const [show, setShow]     = useState(false);
  const needPin = false; // ลบโดยไม่ต้องใส่ PIN (ยืนยันแค่ครั้งเดียว)

  const confirm = () => {
    if(needPin && pin !== userPin) { setErr(true); setPin(""); return; }
    onConfirm();
    onClose();
  };

  return (
    <ModalShell icon="ti-trash" danger title="ลบนัดหมาย" subtitle="การดำเนินการนี้ไม่สามารถย้อนกลับได้" onClose={onClose} maxWidth={400}>
        <div style={{padding:"18px 20px",display:"flex",flexDirection:"column",gap:14}}>
          {/* ชื่อผู้ป่วย */}
          <div style={{padding:"12px 14px",background:"#fef2f2",borderRadius:10,border:"1px solid #fecaca"}}>
            <div style={{fontSize:13,color:"#991b1b",fontWeight:600,marginBottom:3}}>กำลังจะลบ</div>
            <div style={{fontSize:15,fontWeight:700,color:"#7f1d1d"}}>{name}</div>
          </div>

          {/* PIN input */}
          {needPin ? (<>
            <div>
              <div style={{fontSize:14,fontWeight:600,color:"#374151",marginBottom:6,display:"flex",alignItems:"center",gap:6}}>
                <i className="ti ti-lock" style={{fontSize:14,color:"#7c3aed"}}></i>
                กรอก PIN เพื่อยืนยัน
              </div>
              <div style={{position:"relative"}}>
                <input
                  type={show?"text":"password"}
                  value={pin}
                  onChange={e=>{setPin(e.target.value.slice(0,20)); setErr(false);}}
                  onKeyDown={e=>{ if(e.key==="Enter") confirm(); }}
                  placeholder="กรอก PIN"
                  autoFocus
                  style={{width:"100%",padding:"11px 42px 11px 14px",fontSize:17,letterSpacing:4,border:`2px solid ${err?"#fca5a5":pin.length>0?"#7c3aed":"#e2e8f0"}`,borderRadius:10,outline:"none",fontFamily:"monospace",boxSizing:"border-box",background:err?"#fef2f2":"white",textAlign:"center"}}
                />
                <button onClick={()=>setShow(v=>!v)}
                  style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:"#94a3b8",fontSize:17}}>
                  <i className={`ti ${show?"ti-eye-off":"ti-eye"}`}></i>
                </button>
              </div>
              {err && (
                <div style={{marginTop:6,fontSize:14,color:"#dc2626",display:"flex",alignItems:"center",gap:5,padding:"6px 10px",background:"#fef2f2",borderRadius:8}}>
                  <i className="ti ti-alert-triangle" style={{fontSize:14}}></i>
                  PIN ไม่ถูกต้อง
                </div>
              )}
            </div>
          </>) : (
            <div style={{padding:"10px 14px",background:"#fef9c3",borderRadius:10,border:"0.5px solid #fde047",fontSize:14,color:"#854d0e"}}>
              <i className="ti ti-alert-triangle" style={{marginRight:6}}></i>
              ยืนยันว่าต้องการลบนัดหมายนี้ออกจากระบบ
            </div>
          )}

          {/* ปุ่ม */}
          <div style={{display:"flex",gap:8}}>
            <button onClick={onClose}
              style={{flex:1,padding:"11px",borderRadius:10,border:"1px solid #e2e8f0",background:"white",color:"#64748b",cursor:"pointer",fontSize:14,fontWeight:600,fontFamily:FONT}}>
              ยกเลิก
            </button>
            <button onClick={confirm}
              style={{flex:2,padding:"11px",borderRadius:10,border:"none",background:(!needPin||(pin.length>=4))?"#dc2626":"#fca5a5",color:"white",cursor:(!needPin||(pin.length>=4))?"pointer":"not-allowed",fontSize:14,fontWeight:700,fontFamily:FONT,display:"flex",alignItems:"center",justifyContent:"center",gap:7}}>
              <i className="ti ti-trash" style={{fontSize:15}}></i>
              ยืนยันลบ
            </button>
          </div>
        </div>
    </ModalShell>
  );
}

// ── HospActionModal — เลื่อนนัด / ยกเลิก สำหรับ รพ. ────────────────────────────
function HospActionModal({ appt, onClose, onReschedule, onCancel }) {
  const [mode, setMode]       = useState(null);
  const [newDate, setNewDate] = useState(appt.date||"");
  const [reason, setReason]   = useState("");

  const submitReschedule = () => {
    if(!newDate) return;
    onReschedule(newDate, reason.trim());
    onClose();
  };
  const submitCancel = () => {
    onCancel(reason.trim());
    onClose();
  };

  return (
    <ModalShell icon="ti-calendar-event" title={appt.name} subtitle={`HN ${appt.hn} · นัด ${appt.date?.split("-").reverse().join("/")||"-"}`} onClose={onClose} maxWidth={440}>
        <div style={{padding:"16px 20px",display:"flex",flexDirection:"column",gap:12}}>
          {!mode && (<>
            <div style={{fontSize:14,color:"#64748b",marginBottom:4}}>ต้องการดำเนินการอะไร?</div>
            <button onClick={()=>setMode("reschedule")}
              style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",borderRadius:12,border:"1.5px solid #ddd6fe",background:"#f5f3ff",cursor:"pointer",fontFamily:FONT,textAlign:"left",width:"100%"}}>
              <div style={{width:36,height:36,borderRadius:10,background:"#7c3aed",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <i className="ti ti-calendar-event" style={{fontSize:18,color:"white"}}></i>
              </div>
              <div>
                <div style={{fontSize:14,fontWeight:700,color:"#6d28d9"}}>เลื่อนนัดหมาย</div>
                <div style={{fontSize:13,color:"#8b5cf6",marginTop:2}}>เลือกวันใหม่พร้อมระบุเหตุผล</div>
              </div>
            </button>
            <button onClick={()=>setMode("cancel")}
              style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",borderRadius:12,border:"1.5px solid #fecaca",background:"#fef2f2",cursor:"pointer",fontFamily:FONT,textAlign:"left",width:"100%"}}>
              <div style={{width:36,height:36,borderRadius:10,background:"#dc2626",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <i className="ti ti-calendar-x" style={{fontSize:18,color:"white"}}></i>
              </div>
              <div>
                <div style={{fontSize:14,fontWeight:700,color:"#dc2626"}}>ยกเลิกนัดหมาย</div>
                <div style={{fontSize:13,color:"#ef4444",marginTop:2}}>ระบุเหตุผลการยกเลิก</div>
              </div>
            </button>
          </>)}
          {mode==="reschedule" && (<>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
              <button onClick={()=>setMode(null)} style={{background:"none",border:"none",cursor:"pointer",color:"#64748b",fontSize:18,padding:0,lineHeight:1}}>‹</button>
              <span style={{fontSize:14,fontWeight:700,color:"#6d28d9"}}>เลื่อนนัดหมาย</span>
            </div>
            <div>
              <div style={{fontSize:13,fontWeight:600,color:"#374151",marginBottom:5}}>วันนัดใหม่ <span style={{color:"#dc2626"}}>*</span></div>
              <input type="date" value={newDate} onChange={e=>setNewDate(e.target.value)} min={new Date().toISOString().split("T")[0]}
                style={{width:"100%",padding:"9px 12px",borderRadius:9,border:"1px solid #d1d5db",fontSize:14,fontFamily:FONT,boxSizing:"border-box",outline:"none"}}/>
            </div>
            <div>
              <div style={{fontSize:13,fontWeight:600,color:"#374151",marginBottom:5}}>เหตุผลการเลื่อนนัด</div>
              <textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="เช่น ผู้ป่วยติดธุระ, รพ.ขอเลื่อน, ห้องเต็ม..."
                style={{width:"100%",minHeight:75,padding:"9px 12px",borderRadius:9,border:"1px solid #d1d5db",fontSize:14,fontFamily:FONT,resize:"vertical",boxSizing:"border-box",outline:"none"}}/>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={onClose} style={{flex:1,padding:"10px",borderRadius:10,border:"1px solid #d1d5db",background:"white",color:"#64748b",cursor:"pointer",fontSize:14,fontFamily:FONT}}>ยกเลิก</button>
              <button onClick={submitReschedule} disabled={!newDate}
                style={{flex:2,padding:"10px",borderRadius:10,border:"none",background:newDate?"#7c3aed":"#93c5fd",color:"white",cursor:newDate?"pointer":"not-allowed",fontSize:14,fontWeight:700,fontFamily:FONT}}>
                <i className="ti ti-calendar-check" style={{marginRight:6,fontSize:14}}></i>ยืนยันเลื่อนนัด
              </button>
            </div>
          </>)}
          {mode==="cancel" && (<>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
              <button onClick={()=>setMode(null)} style={{background:"none",border:"none",cursor:"pointer",color:"#64748b",fontSize:18,padding:0,lineHeight:1}}>‹</button>
              <span style={{fontSize:14,fontWeight:700,color:"#dc2626"}}>ยกเลิกนัดหมาย</span>
            </div>
            <div style={{padding:"10px 14px",background:"#fef9c3",borderRadius:10,border:"0.5px solid #fde047",fontSize:14,color:"#854d0e"}}>
              <i className="ti ti-alert-triangle" style={{marginRight:6}}></i>
              นัดหมายของ <strong>{appt.name}</strong> จะถูกยกเลิก กรุณาระบุเหตุผล
            </div>
            <div>
              <div style={{fontSize:13,fontWeight:600,color:"#374151",marginBottom:5}}>เหตุผลการยกเลิก <span style={{color:"#dc2626"}}>*</span></div>
              <textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="เช่น ผู้ป่วยไม่สะดวก, อาการดีขึ้น, เปลี่ยนแผนการรักษา..."
                style={{width:"100%",minHeight:75,padding:"9px 12px",borderRadius:9,border:"1px solid #fca5a5",fontSize:14,fontFamily:FONT,resize:"vertical",boxSizing:"border-box",outline:"none"}}/>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={onClose} style={{flex:1,padding:"10px",borderRadius:10,border:"1px solid #d1d5db",background:"white",color:"#64748b",cursor:"pointer",fontSize:14,fontFamily:FONT}}>ไม่ยกเลิก</button>
              <button onClick={submitCancel} disabled={!reason.trim()}
                style={{flex:2,padding:"10px",borderRadius:10,border:"none",background:reason.trim()?"#dc2626":"#fca5a5",color:"white",cursor:reason.trim()?"pointer":"not-allowed",fontSize:14,fontWeight:700,fontFamily:FONT}}>
                <i className="ti ti-calendar-x" style={{marginRight:6,fontSize:14}}></i>ยืนยันยกเลิกนัด
              </button>
            </div>
          </>)}
        </div>
    </ModalShell>
  );
}

function ApptCard({ appt:a, hosp:h, color:c, hospitals, canEdit, isAdmin, isTech=false, movingAppt, isCancelled, onStartMove, onUpdate, onDelete, onBookCpap, salesList=[], isDuplicate=false, hasCpapBooked=false, allAppts=[], userPin="" }) {
  const [mode, setMode]               = useState(null);
  const [showReport, setShowReport]   = useState(false);
  const [form, setForm]               = useState({ name:a.name, phone:a.phone, hn:a.hn, hospId:a.hospId, note:a.note||"", paymentType:a.paymentType||"",stopBang:a.stopBang??"",ess:a.ess??"" });
  const [actionTab, setActionTab]     = useState("reschedule");
  const [reschedDate, setReschedDate] = useState("");
  const [reschedNote, setReschedNote] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [hospAction, setHospAction]     = useState(false);
  const [showDelete,  setShowDelete]    = useState(false);

  const openAction = (e) => { e.stopPropagation(); setMode(mode==="action"?null:"action"); setActionTab("reschedule"); setReschedDate(""); setReschedNote(""); setCancelReason(""); setCustomReason(""); };
  const saveEdit = () => { onUpdate({ ...form, stopBang:toScore(form.stopBang,8), ess:toEss(form.ess) }); setMode(null); };
  const confirmReschedule = () => {
    if(!reschedDate) return;
    onUpdate({ date:reschedDate, note: reschedNote ? `[เลื่อนนัด] ${reschedNote}` : a.note||"", status:"active", cancelReason:"" });
    setMode(null);
  };
  const confirmCancel = () => {
    const reason = cancelReason==="อื่นๆ" ? customReason : cancelReason;
    if(!reason.trim()) return;
    onUpdate({ status:"cancelled", cancelReason:reason, cancelledAt:new Date().toISOString() });
    setMode(null);
  };
  const restoreAppt = () => onUpdate({ status:"active", cancelReason:"", cancelledAt:null });

  const handleJourneyUpdate = (upd) => {
    if(upd._bookCpapTrial) { onBookCpap && onBookCpap(a); return; }
    if(upd._openReport)    { setShowReport(true); return; }
    onUpdate(upd);
  };

  const isRescheduled = a.status==="rescheduled";
  const apptType = a.apptType || "sleep_test";

  const handleHospReschedule = (newDate, reason) => {
    onUpdate({ date:newDate, rescheduleReason:reason||"เลื่อนนัดโดย รพ.", rescheduledAt:new Date().toISOString(), rescheduledBy:"hospital", status:"active" });
  };
  const handleHospCancel = (reason) => {
    onUpdate({ status:"cancelled", cancelReason:reason||"ยกเลิกโดย รพ.", cancelledAt:new Date().toISOString() });
  };

  return (
    <>
    {hospAction && <HospActionModal appt={a} onClose={()=>setHospAction(false)} onReschedule={handleHospReschedule} onCancel={handleHospCancel} />}
    {showDelete && <DeletePinModal name={a.name} userPin={userPin} onConfirm={onDelete} onClose={()=>setShowDelete(false)} />}
    {showReport && (
      <SleepReportModal
        appt={a} hosp={h} hospitals={hospitals}
        onClose={()=>setShowReport(false)}
        onSave={report=>onUpdate({ sleepReport:report })}
      />
    )}
    <div style={{ marginBottom:8, borderRadius:14, overflow:"hidden", border: isCancelled?`1px solid #fecaca`:isRescheduled?`1px solid #fde047`:`1px solid ${T.line}`, background: isCancelled?"#fef9f9":isRescheduled?"#fefce8":T.card, opacity:isCancelled?.7:1 }}>

      {/* Main row */}
      <div style={{ ...R, gap:11, padding:"12px 14px 10px" }}>
        <Avatar name={a.name} hospId={a.hospId} size={38} hospitals={hospitals} />
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ ...R, gap:6, marginBottom:4 }}>
            <div style={{ fontSize:15, fontWeight:700, color:isCancelled?T.faint:T.navy, textDecoration:isCancelled?"line-through":"none", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{a.name}</div>
            {isCancelled && <span style={{ fontSize:12,padding:"2px 7px",borderRadius:8,background:"#fef2f2",color:"#991b1b",fontWeight:700,flexShrink:0 }}>ยกเลิก</span>}
            {isDuplicate && !isCancelled && (
              <span style={{ fontSize:12,padding:"2px 8px",borderRadius:8,background:"#fef9c3",color:"#92400e",fontWeight:700,flexShrink:0,display:"flex",alignItems:"center",gap:3 }}>
                <i className="ti ti-alert-triangle" style={{ fontSize:12 }}></i>ซ้ำ
              </span>
            )}
          </div>
          <div style={{ fontSize:14, color:T.faint, marginBottom:5 }}>HN {a.hn} · {a.phone}</div>
          {/* Journey badge */}
          {!isCancelled && <JourneyBadge apptType={apptType} journeyStatus={a.journeyStatus||"scheduled"} sleepTestType={a.sleepTestType} paymentType={a.paymentType} sleepMed={a.sleepMed} stopBang={a.stopBang} ess={a.ess} />}
          {/* Deadline warning */}
          {!isCancelled && (() => {
            const dl = calcDeadline(a);
            if(!dl) return null;
            const col = dl.isOverdue?"#dc2626":dl.isUrgent?"#c2410c":null;
            if(!col) return null;
            return (
              <div style={{ display:"flex",alignItems:"center",gap:4,marginTop:3 }}>
                <span style={{ fontSize:12,padding:"2px 8px",borderRadius:8,background:dl.isOverdue?"#fee2e2":"#fef9c3",color:col,fontWeight:700,display:"flex",alignItems:"center",gap:3 }}>
                  <i className="ti ti-bell" style={{ fontSize:12 }}></i>
                  {dl.isOverdue?`เกินกำหนด ${Math.abs(dl.remaining)} วัน!`:`ผลออกใน ${dl.remaining} วัน`}
                </span>
              </div>
            );
          })()}
        </div>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:5, flexShrink:0 }}>
          <span style={{ fontSize:13,padding:"3px 10px",borderRadius:10,background:c.bg,color:c.text,fontWeight:600,whiteSpace:"nowrap" }}>{h?.name}</span>
          {!movingAppt && (
            <div style={{ ...R, gap:5, marginTop:4 }}>
              {!isCancelled && (
                <>
                  {isAdmin && (
                    <button onClick={e=>{e.stopPropagation();onStartMove();}}
                      style={{ padding:"5px 10px",fontSize:13,fontWeight:600,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.card,color:T.muted,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}
                      title="ย้ายวัน">
                      <i className="ti ti-arrows-move" style={{ fontSize:14 }}></i>ย้ายวัน
                    </button>
                  )}
                  {canEdit && (
                    <button onClick={e=>{e.stopPropagation();setMode(mode==="edit"?null:"edit");setForm({name:a.name,phone:a.phone,hn:a.hn,hospId:a.hospId,note:a.note||"",paymentType:a.paymentType||"",stopBang:a.stopBang??"",ess:a.ess??""});}}
                      style={{ padding:"5px 10px",fontSize:13,fontWeight:600,border:`0.5px solid ${mode==="edit"?"#3b82f6":T.line}`,borderRadius:8,background:mode==="edit"?T.blueL:T.card,color:mode==="edit"?T.blue:T.muted,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                      <i className="ti ti-edit" style={{ fontSize:14 }}></i>แก้ไข
                    </button>
                  )}
                </>
              )}
              {/* ปุ่มยกเลิก/ลบ */}
              {canEdit && (
                isCancelled
                  ? (
                    <div style={{ display:"flex", gap:5 }}>
                      {isAdmin && (
                        <button onClick={restoreAppt}
                          style={{ padding:"5px 10px",fontSize:13,fontWeight:600,borderRadius:8,border:`0.5px solid ${T.line}`,background:T.card,color:T.green,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                          <i className="ti ti-refresh" style={{ fontSize:14 }}></i>คืนสถานะ
                        </button>
                      )}
                      <button onClick={()=>setShowDelete(true)}
                        style={{ padding:"5px 10px",fontSize:13,fontWeight:600,borderRadius:8,border:"0.5px solid #fecaca",background:"#fef2f2",color:T.red,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                        <i className="ti ti-trash" style={{ fontSize:14 }}></i>ลบถาวร
                      </button>
                    </div>
                  )
                  : (
                    <div style={{display:"flex",gap:5}}>
                      {/* ปุ่มเลื่อนนัด — รพ. และ Admin */}
                      {!isAdmin && (
                        <button onClick={e=>{e.stopPropagation();setHospAction(true);}}
                          style={{ padding:"5px 10px",fontSize:13,fontWeight:600,border:`0.5px solid #bfdbfe`,borderRadius:8,background:T.card,color:"#6d28d9",cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                          <i className="ti ti-calendar-event" style={{ fontSize:14 }}></i>เลื่อน/ยกเลิก
                        </button>
                      )}
                      {isAdmin && (
                        <button onClick={e=>{e.stopPropagation();openAction(e);}}
                          style={{ padding:"5px 10px",fontSize:13,fontWeight:600,border:`0.5px solid #fecaca`,borderRadius:8,background:mode==="action"?"#fef2f2":T.card,color:T.red,cursor:"pointer",display:"flex",alignItems:"center",gap:4 }}>
                          <i className="ti ti-calendar-x" style={{ fontSize:14 }}></i>ยกเลิก
                        </button>
                      )}
                    </div>
                  )
              )}
            </div>
          )}
          {movingAppt?.id===a.id && <span style={{ fontSize:12,padding:"2px 7px",borderRadius:8,background:"#fef9c3",color:"#854d0e",fontWeight:600 }}>กำลังย้าย</span>}
        </div>
      </div>

      {/* Journey progress — only if not cancelled */}
      {!isCancelled && (
        <div style={{ borderTop:`0.5px solid ${T.line}` }}>
          <JourneyPanel appt={a} canEdit={canEdit} onUpdate={handleJourneyUpdate} isAdmin={isAdmin} isTech={isTech} salesList={salesList} hasCpapBooked={hasCpapBooked} allAppointments={allAppts||[]} />
        </div>
      )}

      {/* Cancel reason + note */}
      {isCancelled && a.cancelReason && (
        <div style={{ padding:"4px 14px 10px", display:"flex", alignItems:"center", gap:6 }}>
          <i className="ti ti-message-circle" style={{ fontSize:14,color:"#ef4444",flexShrink:0 }}></i>
          <span style={{ fontSize:13,color:"#991b1b" }}>เหตุผลยกเลิก: {a.cancelReason}</span>
        </div>
      )}
      {a.note && !isCancelled && mode!=="edit" && (
        <div style={{ padding:"2px 14px 10px" }}>
          <div style={{ fontSize:13,color:T.muted,padding:"5px 9px",background:"rgba(0,0,0,0.03)",borderRadius:7,borderLeft:`2px solid ${c.dot}` }}>{a.note}</div>
        </div>
      )}

      {/* ── Edit panel ── */}
      {mode==="edit" && (
        <div style={{ padding:"10px 12px 12px",borderTop:`0.5px solid ${T.line}`,background:T.blueL,...FL,gap:8 }}>
          <div style={{ fontSize:13,fontWeight:700,color:T.blue,marginBottom:2 }}>แก้ไขข้อมูลนัดหมาย</div>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
            {[["ชื่อ-นามสกุล","name"],["เบอร์โทร","phone"],["HN","hn"]].map(([lb,k])=>(
              <div key={k} style={{ ...(k==="name"?{gridColumn:"1/-1"}:{}) }}>
                <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>{lb}</div>
                <input value={form[k]} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} style={{ width:"100%",padding:"6px 10px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:8,outline:"none",background:T.card,color:T.ink,boxSizing:"border-box" }} />
              </div>
            ))}
            {isAdmin && (
              <div style={{ gridColumn:"1/-1" }}>
                <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>โรงพยาบาล</div>
                <select value={form.hospId} onChange={e=>setForm(f=>({...f,hospId:e.target.value}))} style={{ width:"100%",padding:"6px 10px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.card,color:T.ink }}>
                  {hospitals.map(hx=><option key={hx.id} value={hx.id}>{hx.name}</option>)}
                </select>
              </div>
            )}
            <div style={{ gridColumn:"1/-1" }}>
              <div style={{ fontSize:12,color:T.muted,marginBottom:5 }}>สิทธิ์การรักษา</div>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:5 }}>
                {PAYMENT_TYPES.map(pt=>{
                  const on=form.paymentType===pt.key;
                  return (
                    <div key={pt.key} onClick={()=>setForm(f=>({...f,paymentType:on?"":pt.key}))}
                      style={{ padding:"5px 8px",borderRadius:7,cursor:"pointer",border:on?`1.5px solid ${pt.color}`:`0.5px solid ${T.line}`,background:on?pt.bg:T.card,display:"flex",alignItems:"center",gap:4 }}>
                      {pt.fastResult && <i className="ti ti-bolt" style={{ fontSize:12,color:pt.color }}></i>}
                      <span style={{ fontSize:12,fontWeight:on?700:400,color:on?pt.color:T.muted }}>{pt.short}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <ScreeningInputs stopBang={form.stopBang} ess={form.ess} onChange={(k,v)=>setForm(f=>({...f,[k]:v}))} />
            <div style={{ gridColumn:"1/-1" }}>
              <div style={{ fontSize:12,color:T.muted,marginBottom:3 }}>หมายเหตุ</div>
              <input value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="หมายเหตุเพิ่มเติม..." style={{ width:"100%",padding:"6px 10px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:8,outline:"none",background:T.card,color:T.ink,boxSizing:"border-box" }} />
            </div>
          </div>
          <div style={{ ...R,gap:7,marginTop:2 }}>
            <Btn variant="primary" small onClick={saveEdit}><i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก</Btn>
            <Btn variant="outline" small onClick={()=>setMode(null)}>ยกเลิก</Btn>
            {isAdmin && <Btn variant="danger" small style={{ marginLeft:"auto" }} onClick={()=>setShowDelete(true)}><i className="ti ti-trash" style={{ fontSize:14 }}></i> ลบ</Btn>}
          </div>
        </div>
      )}

      {/* ── Action panel (reschedule / cancel tabs) ── */}
      {mode==="action" && (
        <div style={{ borderTop:`0.5px solid #fecaca`, background:"#fff8f8" }}>
          {/* Tab switcher */}
          <div style={{ ...R, borderBottom:`0.5px solid #fecaca` }}>
            {[["reschedule","ti-calendar-time","เลื่อนนัด","#854d0e","#fefce8","#fde68a"],
              ["cancel",     "ti-calendar-x",  "ยกเลิกนัด", T.red,     T.redL,  "#fecaca"]].map(([id,ic,lb,col,bg,br])=>(
              <div key={id} onClick={()=>setActionTab(id)} style={{ flex:1,padding:"9px 0",textAlign:"center",cursor:"pointer",background:actionTab===id?bg:"transparent",borderBottom:actionTab===id?`2px solid ${col}`:"2px solid transparent",transition:"all .15s" }}>
                <i className={`ti ${ic}`} style={{ fontSize:14,color:col,marginRight:5 }}></i>
                <span style={{ fontSize:14,fontWeight:actionTab===id?700:400,color:col }}>{lb}</span>
              </div>
            ))}
          </div>

          {/* Reschedule sub-panel */}
          {actionTab==="reschedule" && (
            <div style={{ padding:"12px 13px 13px",...FL,gap:10 }}>
              <div style={{ fontSize:13,fontWeight:600,color:"#92400e" }}>
                <i className="ti ti-calendar-time" style={{ marginRight:5 }}></i>เลื่อนนัดหมายไปวันที่
              </div>
              <div style={{ ...R,gap:10 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:12,color:T.muted,marginBottom:4 }}>วันที่ใหม่</div>
                  <input type="date" value={reschedDate} onChange={e=>setReschedDate(e.target.value)} min={new Date().toISOString().split("T")[0]} style={{ width:"100%",padding:"7px 11px",fontSize:14,border:`0.5px solid #fde68a`,borderRadius:9,outline:"none",background:"#fff",color:T.ink,boxSizing:"border-box" }} />
                </div>
              </div>
              <div>
                <div style={{ fontSize:12,color:T.muted,marginBottom:4 }}>เหตุผลการเลื่อน (ไม่บังคับ)</div>
                <input value={reschedNote} onChange={e=>setReschedNote(e.target.value)} placeholder="เช่น ผู้ป่วยติดธุระ / รพ.ขอเลื่อน..." style={{ width:"100%",padding:"7px 11px",fontSize:14,border:`0.5px solid #fde68a`,borderRadius:9,outline:"none",background:"#fff",color:T.ink,boxSizing:"border-box" }} />
              </div>
              <div style={{ ...R,gap:7 }}>
                <button onClick={confirmReschedule} disabled={!reschedDate} style={{ padding:"7px 16px",fontSize:14,borderRadius:9,background:reschedDate?"#d97706":"#e5e7eb",color:reschedDate?"#fff":"#9ca3af",border:"none",cursor:reschedDate?"pointer":"not-allowed",fontWeight:600,...R,gap:5 }}>
                  <i className="ti ti-calendar-check" style={{ fontSize:14 }}></i> ยืนยันเลื่อนนัด
                </button>
                <Btn variant="ghost" small onClick={()=>setMode(null)}>ยกเลิก</Btn>
              </div>
            </div>
          )}

          {/* Cancel sub-panel */}
          {actionTab==="cancel" && (
            <div style={{ padding:"12px 13px 13px",...FL,gap:10 }}>
              <div style={{ fontSize:13,fontWeight:600,color:T.red }}>
                <i className="ti ti-calendar-x" style={{ marginRight:5 }}></i>ยกเลิกนัดหมาย — ระบุเหตุผล
              </div>
              <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                {CANCEL_REASONS.map(r=>(
                  <div key={r} onClick={()=>setCancelReason(r)} style={{ padding:"5px 12px",fontSize:13,borderRadius:20,cursor:"pointer",border:cancelReason===r?`1.5px solid ${T.red}`:`0.5px solid #fecaca`,background:cancelReason===r?T.redL:"#fff",color:cancelReason===r?T.red:T.muted,fontWeight:cancelReason===r?600:400,transition:"all .1s" }}>{r}</div>
                ))}
              </div>
              {cancelReason==="อื่นๆ" && (
                <input value={customReason} onChange={e=>setCustomReason(e.target.value)} placeholder="ระบุเหตุผลอื่นๆ..." style={{ padding:"7px 11px",fontSize:14,border:`0.5px solid #fecaca`,borderRadius:9,outline:"none",background:"#fff",color:T.ink }} />
              )}
              <div style={{ ...R,gap:7 }}>
                <Btn variant="danger" small disabled={!cancelReason||(cancelReason==="อื่นๆ"&&!customReason.trim())} onClick={confirmCancel}>
                  <i className="ti ti-x" style={{ fontSize:14 }}></i> ยืนยันยกเลิก
                </Btn>
                <Btn variant="ghost" small onClick={()=>setMode(null)}>ไม่ยกเลิก</Btn>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </>
  );
}

// ── Assign Row (inside each day) ──────────────────────────────────────────────
function AssignRow({ dateKey,techs,assigned,checked,canEdit,canCheckin,onToggleAssign,onToggleCheckin }) {
  const [open,setOpen] = useState(false);
  return (
    <div style={{ borderTop:`0.5px solid ${T.line}`,marginTop:6,paddingTop:8 }}>
      <div style={{ ...R,gap:6,flexWrap:"wrap" }}>
        <span style={{ fontSize:12,color:T.faint,...R,gap:4 }}><i className="ti ti-stethoscope" style={{ fontSize:13 }}></i>Tech:</span>
        {assigned.length===0 && <span style={{ fontSize:12,color:T.faint }}>ยังไม่ assign</span>}
        {assigned.map(id=>{ const t=techs.find(x=>x.id===id); if(!t) return null; const ok=checked.includes(id); const ci=techs.findIndex(x=>x.id===id); const c=TPOOL[ci%TPOOL.length]; return (
          <span key={id} onClick={canCheckin?()=>onToggleCheckin(id):undefined} style={{ fontSize:13,padding:"3px 10px",borderRadius:20,background:ok?"#dcfce7":c.bg,color:ok?"#166534":c.text,fontWeight:500,...R,gap:4,cursor:canCheckin?"pointer":"default",border:`0.5px solid ${ok?"#86efac":c.dot}`,transition:"all .12s" }}>
            {ok&&<i className="ti ti-check" style={{ fontSize:12 }}></i>}{t.name}
          </span>
        );})}
        {canEdit && <button onClick={e=>{e.stopPropagation();setOpen(o=>!o);}} style={{ marginLeft:"auto",fontSize:13,padding:"3px 10px",borderRadius:8,border:`0.5px solid ${T.line}`,background:T.card,color:T.muted,cursor:"pointer" }}>{open?"เสร็จ":"+ Assign"}</button>}
      </div>
      {open && canEdit && (
        <div style={{ marginTop:8,padding:"12px 14px",background:"#f5f3ff",border:"0.5px solid #ddd6fe",borderRadius:10,display:"flex",flexDirection:"column",gap:6 }}>
          {techs.map((t,i)=>{ const c=TPOOL[i%TPOOL.length]; const on=assigned.includes(t.id); return (
            <div key={t.id} onClick={()=>onToggleAssign(t.id)} style={{ ...R,gap:10,padding:"9px 12px",borderRadius:10,cursor:"pointer",background:on?c.bg:T.card,border:`0.5px solid ${on?c.dot:T.line}`,transition:"all .1s" }}>
              <TAvatar tech={t} techs={techs} size={28} />
              <span style={{ fontSize:14,color:on?c.text:T.ink,fontWeight:on?700:400,flex:1 }}>{t.name}</span>
              {on&&<i className="ti ti-check" style={{ fontSize:15,color:c.dot }}></i>}
            </div>
          );})}
        </div>
      )}
    </div>
  );
}

// ── Line Message Parser (Regex — ไม่ต้องใช้ AI API) ──────────────────────────
function parseLineText(text, defaultHospId) {
  const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(l=>l.length>0);

  // isPhone: เบอร์โทร 08/06/09 ขึ้นต้น 9-11 หลัก — ต้องตรวจก่อน isBlockStart
  const isPhone   = l => /^0[6-9]\d{7,9}$/.test(l.replace(/[-\s]/g,""));
  // isBlockStart: bare HN digits — ยกเว้น phone number
  const isBlockStart = l => !isPhone(l) && (/^\d{6,12}$/.test(l) || /^\d[-\/]\d{2,3}[-\/]\d+/.test(l));
  // isHNField: ทุก format สำหรับ extract — ยกเว้น phone
  const isHNField = l => !isPhone(l) && (isBlockStart(l) || /^(hn|HN)\s*[:\-\s]\s*[\d\-]+/i.test(l));
  // isNameStart: ชื่อนำ
  const isNameStart = l => /^(น\.ส\.|นส\.|นางสาว|นาย|นาง|คุณ|ด\.ญ\.|ดญ\.|เด็กหญิง|ด\.ช\.|ดช\.|เด็กชาย|mr\.|ms\.|mrs\.|miss\.|dr\.)/i.test(l);

  const blocks = [];
  let cur = [], curHasName = false;
  lines.forEach(l => {
    // ตัด block ใหม่เมื่อ: พบ bare HN (ไม่ใช่ phone) หรือ พบชื่อใหม่หลังจากมีชื่อแล้ว
    const brk = (isBlockStart(l) && cur.length>0) || (isNameStart(l) && curHasName && cur.length>0);
    if(brk) { blocks.push([...cur]); cur=[]; curHasName=false; }
    if(isNameStart(l)) curHasName=true;
    cur.push(l);
  });
  if(cur.length) blocks.push(cur);

  const today = new Date().toISOString().split("T")[0];
  const results = [];

  blocks.forEach((blines, bi) => {
    let hn="", name="", phone="", date="", diagnosis="";
    blines.forEach(l => {
      if(!hn && isHNField(l)) {
        hn = l.replace(/^(hn|HN)\s*[:\-\s]\s*/i,"").replace(/\//g,"-").trim(); return;
      }
      if(!diagnosis && /(?:โรค|โรคประจำตัว|underlying|dx|diagnosis|ประวัติ)/i.test(l)) {
        diagnosis = l.replace(/^(?:โรค|โรคประจำตัว|underlying|dx|diagnosis|ประวัติ)[:\s]*/i,"").trim()||"—"; return;
      }
      if(!phone) {
        const kw = l.match(/(?:โทร|tel|phone|เบอร์|mobile)\s*[:\s]?\s*([\d\-\+\s]{8,15})/i);
        if(kw) { phone=kw[1].replace(/[-\s]/g,"").trim(); return; }
        const bare = l.replace(/[-\s]/g,"");
        if(/^0\d{8,9}$/.test(bare)) { phone=bare; return; }
      }
      if(!date && /(?:จอง|วันที่|นัด|date|วัน|คิว)/i.test(l)) {
        // ลองแปลงชื่อเดือนภาษาไทยก่อน เช่น "2 กันยายน 2569"
        const THAI_MONTHS = {มกราคม:1,กุมภาพันธ์:2,มีนาคม:3,เมษายน:4,พฤษภาคม:5,มิถุนายน:6,กรกฎาคม:7,สิงหาคม:8,กันยายน:9,ตุลาคม:10,พฤศจิกายน:11,ธันวาคม:12,"ม.ค.":1,"ก.พ.":2,"มี.ค.":3,"เม.ย.":4,"พ.ค.":5,"มิ.ย.":6,"ก.ค.":7,"ส.ค.":8,"ก.ย.":9,"ต.ค.":10,"พ.ย.":11,"ธ.ค.":12};
        const thaiM = l.match(/(\d{1,2})\s+([ก-ฮ][^\d\s]*\.?)\s+(\d{2,4})/);
        if(thaiM) {
          const d2=parseInt(thaiM[1]), mo2=THAI_MONTHS[thaiM[2].trim()]||1;
          let yr2=parseInt(thaiM[3]);
          if(yr2<100) yr2+=2500; if(yr2>2400) yr2-=543;
          if(yr2<2000||yr2>2100) yr2=new Date().getFullYear();
          date=`${yr2}-${String(mo2).padStart(2,"0")}-${String(d2).padStart(2,"0")}`;
        } else {
          const dm = l.match(/(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?/);
          if(dm) {
            // ถ้า dm[1]>12 แสดงว่าเป็นวัน (ไม่ใช่เดือน) format = d/m/y
            // ถ้า dm[2]>12 แสดงว่า dm[1] ต้องเป็นเดือน format = m/d/y → swap
            let d=parseInt(dm[1]), mo=parseInt(dm[2]);
            if(d>12 && mo<=12) { /* d/m/y — ถูกแล้ว */ }
            else if(mo>12 && d<=12) { [d,mo]=[mo,d]; } // swap m/d → d/m
            // else ambiguous — ใช้ d/m/y ตามปกติ
            let yr=dm[3]?parseInt(dm[3]):new Date().getFullYear()+543;
            // ปี 2 หลัก: ถ้า < 100 บวก 2500 (พ.ศ.) แล้วแปลง
            if(yr<100) yr += (yr>=43 ? 2500 : 2600);
            if(yr>2400) yr-=543;
            if(yr<2000||yr>2100) yr=new Date().getFullYear();
            date=`${yr}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
          }
        }
        return;
      }
      if(!name && isNameStart(l)) { name=l.trim(); return; }
      if(!name && !/^\d/.test(l) && l.length>=4 && l.length<=80 &&
        !/^(ชื่อ|รพ|hospital|HN|โทร|เบอร์|tel|phone|date|วัน|จอง|นัด|โรค|dx|hn)/i.test(l)) {
        name=l; return;
      }
    });

    if(!hn&&!name) return;
    // Validate phone — ต้อง 10 หลัก
    const phoneDigits = phone.replace(/\D/g,"");
    const phoneValid  = phoneDigits.length===10;

    results.push({
      id: `p${Date.now()}_${bi}_${Math.random().toString(36).slice(2,7)}`,
      hn:         hn||"—",
      name:       name||"ไม่ระบุชื่อ",
      phone:      phoneValid ? phoneDigits : phone,
      phoneError: !phoneValid && phone ? `เบอร์ไม่ครบ 10 หลัก (${phoneDigits.length} หลัก)` : phone?"":  "ไม่มีเบอร์โทร",
      date:       date||today,
      note:       diagnosis ? `โรคประจำตัว: ${diagnosis}` : "",
      diagnosis,
      hospId:     defaultHospId||"",
      status:"active", apptType:"sleep_test", sleepTestType:"full_night",
      journeyStatus:"scheduled", cancelReason:"", cancelledAt:null,
    });
  });
  return results;
}

// ── Paste View ────────────────────────────────────────────────────────────────
function PasteView({ user, hospitals, setAppointments }) {
  const textareaRef = useRef(null);
  const [text,    setText]   = useState("");
  const [parsed,  setParsed] = useState([]);
  const [saved,   setSaved]  = useState(false);
  const [error,   setError]  = useState("");

  // อ่านค่าจาก ref โดยตรงเพื่อป้องกัน controlled-input bug
  const getTextValue = () => textareaRef.current?.value ?? text;

  const parse = () => {
    const val = getTextValue().trim();
    if(!val) return;
    setError(""); setParsed([]);
    try {
      const results = parseLineText(val, user.hospId||hospitals[0]?.id);
      if(!results||results.length===0) {
        setError("ไม่พบข้อมูล — ตรวจสอบว่าข้อความมีรหัส HN (เลข) ชื่อ และโทรศัพท์");
      } else {
        setParsed(results);
      }
    } catch(e) {
      setError("เกิดข้อผิดพลาด: " + e.message);
    }
  };

  const save = () => {
    setAppointments(p=>[...p,...parsed]);
    setSaved(true);
    setTimeout(()=>{ setSaved(false); setParsed([]); setText(""); if(textareaRef.current) textareaRef.current.value=""; }, 2000);
  };

  const updateParsed = (id, upd) => setParsed(p=>p.map(x=>x.id===id?{...x,...upd}:x));

  const safeFmt = s => {
    if(!s) return "—";
    try { const d=new Date(s); if(isNaN(d.getTime()))return s; const dd=String(d.getDate()).padStart(2,"0"),mm=String(d.getMonth()+1).padStart(2,"0"); return `${dd}/${mm}/${d.getFullYear()+543}`; } catch(e){return s;}
  };

  return (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:20, display:"flex", flexDirection:"column", gap:16 }}>
      <div style={{ background:T.card, border:`0.5px solid ${T.line}`, borderRadius:16, padding:18 }}>

        <div style={{ display:"flex", gap:10, marginBottom:14 }}>
          <div style={{ width:32, height:32, borderRadius:9, background:"#f0f9ff", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <i className="ti ti-brand-line" style={{ fontSize:17, color:"#0284c7" }}></i>
          </div>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:T.ink }}>วางข้อความจาก Line</div>
            <div style={{ fontSize:13, color:T.faint }}>รองรับหลายรายการในครั้งเดียว</div>
          </div>
        </div>

        {/* Format guide */}
        <div style={{ marginBottom:12, padding:"10px 14px", background:"#f0f9ff", borderRadius:10, border:"1px solid #bae6fd" }}>
          <div style={{ fontSize:13, fontWeight:700, color:"#0369a1", marginBottom:8, display:"flex", alignItems:"center", gap:6 }}>
            <i className="ti ti-info-circle" style={{ fontSize:14 }}></i> รูปแบบข้อความที่รองรับ
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            <div>
              <div style={{ fontSize:12, fontWeight:600, color:"#0369a1", marginBottom:5 }}>ตัวอย่าง 1 รายการ</div>
              <div style={{ padding:"8px 10px", background:"white", borderRadius:8, border:"0.5px solid #bae6fd", fontFamily:"monospace", fontSize:13, color:"#1e293b", lineHeight:1.9 }}>
                12349999<br/>
                น.ส.มีนา มืนม<br/>
                โทร0812345000<br/>
                จองวันที่1/7/69<br/>
                <span style={{ color:"#059669" }}>โรค DM, HT</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize:12, fontWeight:600, color:"#0369a1", marginBottom:5 }}>หลายรายการ (เว้นบรรทัด)</div>
              <div style={{ padding:"8px 10px", background:"white", borderRadius:8, border:"0.5px solid #bae6fd", fontFamily:"monospace", fontSize:13, color:"#1e293b", lineHeight:1.9 }}>
                12349999<br/>
                น.ส.มีนา มืนม<br/>
                โทร0812345000<br/>
                จองวันที่1/7/69<br/>
                โรค DM<br/>
                <span style={{ color:"#94a3b8" }}>(เว้นบรรทัด)</span><br/>
                87654321<br/>
                นายสมชาย มีสุข<br/>
                ...
              </div>
            </div>
          </div>
          <div style={{ marginTop:8, display:"flex", flexWrap:"wrap", gap:5 }}>
            {[
              ["HN","12345678","#e0f2fe","#0369a1"],
              ["ชื่อ","น.ส./นาย/นาง","#e0f2fe","#0369a1"],
              ["โทร ★","10 หลัก บังคับ","#fef9c3","#92400e"],
              ["วันที่","จองวันที่1/10/69","#e0f2fe","#0369a1"],
              ["โรค","โรค DM, HT (ไม่บังคับ)","#dcfce7","#166534"],
            ].map(([k,v,bg,col])=>(
              <div key={k} style={{ fontSize:12, padding:"3px 9px", borderRadius:20, background:bg, color:col, display:"flex", gap:5 }}>
                <strong>{k}:</strong> {v}
              </div>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          defaultValue={text}
          onChange={e=>setText(e.target.value)}
          placeholder={"วางข้อความจาก Line ที่นี่...\n\nตัวอย่าง:\n12349999\nน.ส.มีนา มืนม\nโทร0812345000\nจองวันที่1/7/69\nโรค DM, HT"}
          style={{ width:"100%", minHeight:140, height:140, display:"block", padding:"11px 13px", fontSize:14, fontFamily:"monospace", border:`1px solid ${T.line}`, borderRadius:10, background:"white", color:T.ink, resize:"vertical", outline:"none", lineHeight:1.9, boxSizing:"border-box" }}
        />

        <div style={{ marginTop:11 }}>
          <Btn variant="primary" onClick={parse}>
            <i className="ti ti-file-search" style={{ fontSize:15 }}></i>
            แปลงข้อความ
          </Btn>
        </div>

        {error && (
          <div style={{ marginTop:10, padding:"9px 13px", background:T.redL, border:"0.5px solid #fecaca", borderRadius:10, fontSize:14, color:"#991b1b", display:"flex", alignItems:"center", gap:8 }}>
            <i className="ti ti-alert-circle" style={{ fontSize:15 }}></i>{error}
          </div>
        )}
      </div>

      {/* Results */}
      {parsed.length>0 && (
        <div style={{ background:T.card, border:`0.5px solid ${T.line}`, borderRadius:16, overflow:"hidden" }}>
          {/* Header */}
          <div style={{ padding:"13px 16px", borderBottom:`0.5px solid ${T.line}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <i className="ti ti-check-circle" style={{ fontSize:17, color:T.green }}></i>
              <span style={{ fontSize:14, fontWeight:700, color:T.ink }}>พบ {parsed.length} รายการ</span>
              {parsed.some(a=>a.phoneError||!a.diagnosis) && (
                <span style={{ fontSize:13, padding:"2px 9px", borderRadius:10, background:"#fef9c3", color:"#92400e", fontWeight:600 }}>
                  ⚠ บางรายการไม่สมบูรณ์
                </span>
              )}
            </div>
            <Btn variant="green" small onClick={save}>
              <i className={`ti ${saved?"ti-check":"ti-calendar-plus"}`} style={{ fontSize:14 }}></i>
              {saved?"บันทึกแล้ว!":"บันทึกทั้งหมด"}
            </Btn>
          </div>

          {/* Each result */}
          {parsed.map((a,idx)=>{
            const c = hc(a.hospId,hospitals);
            const hasErr = !!(a.phoneError || !a.diagnosis);
            return (
              <div key={a.id} style={{ padding:"12px 16px", borderBottom:idx<parsed.length-1?`0.5px solid ${T.line}`:"none", background:hasErr?"#fffbeb":"white" }}>
                {/* Main row */}
                <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:hasErr?8:0 }}>
                  <Avatar name={a.name} hospId={a.hospId} size={38} hospitals={hospitals}/>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14, fontWeight:600, color:T.ink }}>{a.name}</div>
                    <div style={{ fontSize:13, color:T.faint, marginTop:1 }}>HN {a.hn} · {a.phone||"—"}</div>
                    {a.diagnosis && (
                      <div style={{ fontSize:13, color:"#059669", marginTop:2 }}>โรค: {a.diagnosis}</div>
                    )}
                  </div>
                  <div style={{ fontSize:14, fontWeight:600, color:c.text, background:c.bg, padding:"4px 9px", borderRadius:8, whiteSpace:"nowrap" }}>
                    {safeFmt(a.date)}
                  </div>
                  {user.role==="admin" && (
                    <select value={a.hospId} onChange={e=>updateParsed(a.id,{hospId:e.target.value})}
                      style={{ padding:"5px 8px", fontSize:13, border:`0.5px solid ${T.line}`, borderRadius:8, background:T.surf, color:T.ink }}>
                      {hospitals.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                  )}
                </div>

                {/* Warnings + quick-fix */}
                {hasErr && (
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    {a.phoneError && (
                      <div style={{ fontSize:13, padding:"5px 10px", borderRadius:8, background:"#fef2f2", border:"1px solid #fecaca", color:"#dc2626", display:"flex", alignItems:"center", gap:6 }}>
                        <i className="ti ti-alert-circle" style={{ fontSize:13 }}></i>
                        เบอร์โทร: {a.phoneError} →
                        <input
                          value={a.phone}
                          onChange={e=>{
                            const digits=e.target.value.replace(/\D/g,"").slice(0,10);
                            updateParsed(a.id,{
                              phone:digits,
                              phoneError:digits.length===10?"":digits.length>0?`ไม่ครบ 10 หลัก (${digits.length} หลัก)`:"ไม่มีเบอร์โทร"
                            });
                          }}
                          placeholder="0XXXXXXXXX" maxLength={10}
                          style={{ padding:"2px 8px", fontSize:13, border:"1px solid #fecaca", borderRadius:6, width:110, outline:"none", fontFamily:"monospace" }}
                        />
                      </div>
                    )}
                    {!a.diagnosis && (
                      <div style={{ fontSize:13, padding:"5px 10px", borderRadius:8, background:"#f0fdf4", border:"1px solid #86efac", color:"#059669", display:"flex", alignItems:"center", gap:6 }}>
                        <i className="ti ti-heart-plus" style={{ fontSize:13 }}></i>
                        โรคประจำตัว:
                        <input
                          value={a.diagnosis||""}
                          onChange={e=>{
                            const dx=e.target.value;
                            updateParsed(a.id,{ diagnosis:dx, note:dx?`โรคประจำตัว: ${dx}`:"" });
                          }}
                          placeholder="DM, HT, ..."
                          style={{ padding:"2px 8px", fontSize:13, border:"1px solid #86efac", borderRadius:6, width:130, outline:"none" }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


// ── Manage Hospitals ──────────────────────────────────────────────────────────
// ── จัดการข้อมูลแพทย์ — ประวัติ + ค่าอ่านผลต่อสิทธิ์การรักษา ─────────────────────
const BLANK_DOCTOR = { id:"", name:"", nameTh:"", license:"", specialty:"", affiliation:"", phone:"", email:"", photo:"", note:"", active:true, fees:{} };
function compressPhoto(file, cb) {
  const r = new FileReader();
  r.onload = ev => { const img = new Image(); img.onload = () => {
    const M = 320, k = Math.min(1, M/Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height); cb(c.toDataURL("image/jpeg",0.82)); };
    img.src = ev.target.result; };
  r.readAsDataURL(file);
}
function DoctorModal({ doctor, onSave, onClose, takenNames }) {
  const [f, setF] = useState({ ...BLANK_DOCTOR, ...doctor, fees:{...(doctor.fees||{})} });
  const [err, setErr] = useState("");
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const inp = { width:"100%", padding:"9px 11px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const Lbl = ({t,req}) => <div style={{ fontSize:13, fontWeight:600, color:T.muted, marginBottom:4 }}>{t}{req&&<span style={{color:"#dc2626"}}> *</span>}</div>;
  const Sec = ({t}) => <div style={{ gridColumn:"1/-1", fontSize:14, fontWeight:800, color:"#5b21b6", marginTop:6, paddingBottom:4, borderBottom:"1px solid #ede9fe" }}>{t}</div>;
  const fld = (k,lb,o={}) => (<div style={o.full?{gridColumn:"1/-1"}:{}}><Lbl t={lb} req={o.req}/><input type={o.type||"text"} value={f[k]||""} placeholder={o.ph||""} onChange={e=>set(k,e.target.value)} style={inp}/></div>);
  const submit = () => {
    if(!f.name.trim()) { setErr("กรุณากรอกชื่อแพทย์ (ภาษาอังกฤษตามที่ใช้ใน Report)"); return; }
    if(!f.license.trim()) { setErr("กรุณากรอกเลขใบอนุญาต เช่น ว. 12345"); return; }
    if(takenNames.includes(f.name.trim())) { setErr("มีแพทย์ชื่อนี้อยู่แล้ว"); return; }
    const fees = {}; Object.entries(f.fees).forEach(([k,v])=>{ if(v!==""&&!isNaN(Number(v))) fees[k]=Number(v); });
    onSave({ ...f, name:f.name.trim(), license:f.license.trim(), fees, id:f.id||("d"+Date.now()) });
  };
  return (
    <ModalShell icon="ti-user-heart" title={doctor.id?"แก้ไขข้อมูลแพทย์":"เพิ่มแพทย์"} subtitle="ประวัติแพทย์และค่าอ่านผล" onClose={onClose} maxWidth={760}
      footer={<><button onClick={onClose} style={modalGhostBtn}>ยกเลิก</button><button onClick={submit} style={modalPrimaryBtn}>บันทึก</button></>}>
      <div style={{ display:"grid", gridTemplateColumns:"170px 1fr", gap:18, padding:"16px 20px" }}>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10 }}>
          <div style={{ width:132, height:132, borderRadius:"50%", border:"3px solid #7c3aed", overflow:"hidden", background:"#f5f3ff", display:"flex", alignItems:"center", justifyContent:"center" }}>
            {f.photo ? <img src={f.photo} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <i className="ti ti-user" style={{ fontSize:56, color:"#c4b5fd" }}></i>}
          </div>
          <label style={{ fontSize:13, color:"#6d28d9", fontWeight:700, cursor:"pointer", padding:"6px 12px", borderRadius:8, background:"#f5f3ff" }}>
            {f.photo?"เปลี่ยนรูป":"อัปโหลดรูป"}
            <input type="file" accept="image/*" style={{ display:"none" }} onChange={e=>{ const fl=e.target.files?.[0]; if(fl) compressPhoto(fl,d=>set("photo",d)); e.target.value=""; }}/>
          </label>
          {f.photo && <button onClick={()=>set("photo","")} style={{ border:"none", background:"none", color:"#94a3b8", fontSize:12, cursor:"pointer" }}>ลบรูป</button>}
          <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, color:f.active?"#059669":"#94a3b8", fontWeight:700, cursor:"pointer", marginTop:6 }}>
            <input type="checkbox" checked={f.active!==false} onChange={e=>set("active",e.target.checked)}/> เปิดใช้งาน
          </label>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, alignContent:"start" }}>
          <Sec t="ข้อมูลส่วนตัว"/>
          {fld("name","ชื่อ (อังกฤษ — แสดงใน Report)",{full:true,req:true,ph:"Firstname Lastname, M.D."})}
          {fld("nameTh","ชื่อ-นามสกุล (ไทย)",{full:true})}
          {fld("license","เลขใบอนุญาตประกอบวิชาชีพ",{req:true,ph:"ว. 12345"})}
          {fld("specialty","สาขา / ความเชี่ยวชาญ",{ph:"เช่น อายุรแพทย์โรคระบบการหายใจ"})}
          {fld("affiliation","สังกัด / โรงพยาบาล",{full:true})}
          {fld("phone","เบอร์โทร",{type:"tel"})}
          {fld("email","อีเมล",{type:"email"})}
          <Sec t="ค่าอ่านผลต่อ case (บาท) — แยกตามสิทธิ์การรักษา"/>
          <div style={{ gridColumn:"1/-1", fontSize:12.5, color:T.muted, marginTop:-4 }}>เว้นว่าง = ใช้ค่ามาตรฐาน (ประกันสังคม/เบิกกรมบัญชีกลาง 1,500 · อื่นๆ 2,000)</div>
          {PAYMENT_TYPES.map(pt=>(
            <div key={pt.key}>
              <Lbl t={pt.label}/>
              <input type="number" inputMode="numeric" value={f.fees[pt.key]??""} placeholder={String(READING_FEES[pt.key]||1500)}
                onChange={e=>setF(x=>({...x,fees:{...x.fees,[pt.key]:e.target.value}}))} style={inp}/>
            </div>
          ))}
          {fld("note","หมายเหตุ",{full:true})}
          {err && <div style={{ gridColumn:"1/-1", fontSize:14, color:"#dc2626", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"7px 10px" }}>{err}</div>}
        </div>
      </div>
    </ModalShell>
  );
}
// ── CPAP Specification: แคตตาล็อกเครื่อง 3 แบรนด์ + สเปก + ใบอนุญาต ──
const SPEC_BRANDS = ["ResMed","Hingmed","Ventmed"];
const SPEC_BRAND_COLOR = { ResMed:"#7c3aed", Hingmed:"#0891b2", Ventmed:"#059669" };
const SPEC_TYPES = ["เครื่อง CPAP","เครื่อง Auto CPAP (APAP)","เครื่อง BiPAP / BiLevel","เครื่อง BiPAP ST / ASV","เครื่องเดินทาง (Travel)","หน้ากาก (Mask)","Humidifier / ท่อ","อุปกรณ์เสริม / อะไหล่","อื่นๆ"];
const LIC_TYPES = ["ใบอนุญาต อย. (นำเข้า/ผลิต)","ใบอนุญาตขาย / ใบรับแจ้ง อย.","CE Certificate","FDA","ISO","คู่มือ / Brochure","อื่นๆ"];
const SPEC_TEMPLATE = ["ช่วงแรงดัน (cmH₂O)","ระดับเสียง (dBA)","น้ำหนัก","ขนาด (กว้าง×ยาว×สูง)","Humidifier","การเชื่อมต่อ (Bluetooth / 4G / SD)","การรับประกัน"];
const BLANK_SPEC = { id:"", brand:"ResMed", type:SPEC_TYPES[1], code:"", name:"", model:"", description:"", detail:"", photo:"", active:true, specs:[], licenses:[] };
function productPhoto(file, cb) {
  const r = new FileReader();
  r.onload = ev => { const img = new Image(); img.onload = () => {
    const M = 520, k = Math.min(1, M/Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
    const x = c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height); cb(c.toDataURL("image/jpeg",0.85)); };
    img.src = ev.target.result; };
  r.readAsDataURL(file);
}
const licStatus = (l) => {
  if(!l.expiry) return null;
  const d = Math.ceil((new Date(l.expiry)-new Date(new Date().toISOString().slice(0,10)))/86400000);
  if(d<0) return { key:"expired", label:"หมดอายุแล้ว", color:"#dc2626", bg:"#fef2f2", d };
  if(d<=90) return { key:"soon", label:`หมดใน ${d} วัน`, color:"#d97706", bg:"#fef9c3", d };
  return { key:"ok", label:"ยังไม่หมดอายุ", color:"#059669", bg:"#d1fae5", d };
};
const prodLicStatus = (p) => {
  const sts = (p.licenses||[]).map(licStatus).filter(Boolean);
  if(!(p.licenses||[]).length) return { key:"none", label:"ยังไม่มีใบอนุญาต", color:"#64748b", bg:"#f1f5f9" };
  return sts.find(s=>s.key==="expired") || sts.find(s=>s.key==="soon") || sts[0] || { key:"ok", label:"มีใบอนุญาต", color:"#059669", bg:"#d1fae5" };
};
const fmtThD = s => { if(!s) return "—"; const d=new Date(s); return isNaN(d)?s:`${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()+543}`; };

function SpecModal({ item, onSave, onClose, takenCodes }) {
  const [f, setF] = useState({ ...BLANK_SPEC, ...item, specs:(item.specs||[]).map(x=>({...x})), licenses:(item.licenses||[]).map(x=>({...x})) });
  const [tab, setTab] = useState("product");
  const [err, setErr] = useState("");
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const inp = { width:"100%", padding:"9px 11px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const Lbl = ({t,req}) => <div style={{ fontSize:13, fontWeight:600, color:T.muted, marginBottom:4 }}>{t}{req&&<span style={{color:"#dc2626"}}> *</span>}</div>;
  const fld = (k,lb,o={}) => (<div style={o.full?{gridColumn:"1/-1"}:{}}><Lbl t={lb} req={o.req}/><input type="text" value={f[k]??""} placeholder={o.ph||""} onChange={e=>set(k,e.target.value)} style={inp}/></div>);
  const tabBtn = (k,lb) => <button onClick={()=>setTab(k)} style={{ padding:"9px 26px", borderRadius:22, border:"1.5px solid #7c4a9e", background:tab===k?"#7c4a9e":"white", color:tab===k?"white":"#7c4a9e", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:FONT }}>{lb}</button>;
  const setSpec = (i,k,v) => set("specs", f.specs.map((x,j)=>j===i?{...x,[k]:v}:x));
  const setLic = (i,k,v) => set("licenses", f.licenses.map((x,j)=>j===i?{...x,[k]:v}:x));
  const upFile = (i,file) => { if(!file) return; if(file.size>3*1024*1024){ setErr("ไฟล์ใหญ่เกิน 3 MB — ลดขนาดไฟล์ก่อนอัปโหลด"); return; } setErr(""); const r=new FileReader(); r.onload=ev=>setLic(i,"file",{name:file.name,size:file.size,dataUrl:ev.target.result}); r.readAsDataURL(file); };
  const submit = () => {
    if(!f.code.trim()) { setErr("กรุณากรอกรหัสสินค้า"); setTab("product"); return; }
    if(!f.name.trim()) { setErr("กรุณากรอกชื่อสินค้า"); setTab("product"); return; }
    if(takenCodes.includes(f.code.trim().toLowerCase())) { setErr("มีรหัสสินค้านี้อยู่แล้ว"); setTab("product"); return; }
    onSave({ ...f, code:f.code.trim(), name:f.name.trim(), specs:f.specs.filter(s=>s.label.trim()||s.value.trim()), id:f.id||("sp"+Date.now()) });
  };
  return (
    <ModalShell icon="ti-box" title={item.id?"แก้ไขข้อมูลสินค้า":"เพิ่มสินค้า"} subtitle="CPAP Specification" onClose={onClose} maxWidth={860}
      footer={<><button onClick={onClose} style={modalGhostBtn}>ยกเลิก</button><button onClick={submit} style={modalPrimaryBtn}>บันทึก</button></>}>
      <div style={{ padding:"14px 22px 0", display:"flex", gap:10 }}>{tabBtn("product","Product")}{tabBtn("license",`ใบอนุญาต / เอกสาร (${f.licenses.length})`)}</div>
      {tab==="product" && (
        <div style={{ display:"grid", gridTemplateColumns:"190px 1fr", gap:20, padding:"16px 22px" }}>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10 }}>
            <div style={{ width:180, height:150, borderRadius:12, border:"2px solid #7c4a9e", overflow:"hidden", background:"#faf8ff", display:"flex", alignItems:"center", justifyContent:"center" }}>
              {f.photo ? <img src={f.photo} alt="" style={{ width:"100%", height:"100%", objectFit:"contain", background:"#fff" }}/> : <i className="ti ti-photo" style={{ fontSize:48, color:"#c4b5fd" }}></i>}
            </div>
            <label style={{ fontSize:13, color:"#6d28d9", fontWeight:700, cursor:"pointer", padding:"6px 14px", borderRadius:8, background:"#f5f3ff" }}>
              {f.photo?"เปลี่ยนรูป":"เลือกรูป"}
              <input type="file" accept="image/png,image/jpeg" style={{ display:"none" }} onChange={e=>{ const fl=e.target.files?.[0]; if(fl) productPhoto(fl,d=>set("photo",d)); e.target.value=""; }}/>
            </label>
            {f.photo && <button onClick={()=>set("photo","")} style={{ border:"none", background:"none", color:"#94a3b8", fontSize:12, cursor:"pointer" }}>ลบรูป</button>}
            <div style={{ fontSize:12, color:T.faint, textAlign:"center" }}>ไฟล์ที่รองรับ .JPEG .PNG</div>
            <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, color:f.active?"#059669":"#94a3b8", fontWeight:700, cursor:"pointer" }}>
              <input type="checkbox" checked={f.active!==false} onChange={e=>set("active",e.target.checked)}/> เปิดการใช้งานอยู่
            </label>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, alignContent:"start" }}>
            <div><Lbl t="แบรนด์" req/><select value={f.brand} onChange={e=>set("brand",e.target.value)} style={inp}>{SPEC_BRANDS.map(b=><option key={b}>{b}</option>)}</select></div>
            <div><Lbl t="ประเภท"/><select value={f.type} onChange={e=>set("type",e.target.value)} style={inp}>{SPEC_TYPES.map(b=><option key={b}>{b}</option>)}</select></div>
            {fld("code","รหัสสินค้า",{req:true,ph:"เช่น ASFH-01-0001"})}
            {fld("name","ชื่อสินค้า",{req:true,ph:"เช่น AirSense 10 AutoSet"})}
            {fld("model","รุ่น / Model",{full:true})}
            <div style={{ gridColumn:"1/-1" }}><Lbl t="คำอธิบายสั้น"/><textarea value={f.description} onChange={e=>set("description",e.target.value)} rows={2} style={{ ...inp, resize:"vertical" }}/></div>
            <div style={{ gridColumn:"1/-1", fontSize:14, fontWeight:800, color:"#5b21b6", marginTop:4, paddingBottom:4, borderBottom:"1px solid #ede9fe", ...R, justifyContent:"space-between" }}>
              <span>สเปกเครื่อง</span>
              <span style={{ display:"flex", gap:8 }}>
                {f.specs.length===0 && <button onClick={()=>set("specs",SPEC_TEMPLATE.map(l=>({label:l,value:""})))} style={{ border:"1px solid #ddd6fe", background:"#f5f3ff", color:"#6d28d9", borderRadius:8, padding:"3px 10px", fontSize:12.5, cursor:"pointer", fontFamily:FONT }}>ใช้หัวข้อมาตรฐาน</button>}
                <button onClick={()=>set("specs",[...f.specs,{label:"",value:""}])} style={{ border:"1px solid #ddd6fe", background:"#f5f3ff", color:"#6d28d9", borderRadius:8, padding:"3px 10px", fontSize:12.5, cursor:"pointer", fontFamily:FONT }}>+ เพิ่มหัวข้อ</button>
              </span>
            </div>
            {f.specs.map((s,i)=>(
              <div key={i} style={{ gridColumn:"1/-1", display:"grid", gridTemplateColumns:"1fr 1.4fr 32px", gap:8 }}>
                <input value={s.label} placeholder="หัวข้อ" onChange={e=>setSpec(i,"label",e.target.value)} style={inp}/>
                <input value={s.value} placeholder="ค่า / รายละเอียด" onChange={e=>setSpec(i,"value",e.target.value)} style={inp}/>
                <button onClick={()=>set("specs",f.specs.filter((_,j)=>j!==i))} style={{ border:"1px solid #fecaca", background:"#fef2f2", color:"#dc2626", borderRadius:8, cursor:"pointer" }}><i className="ti ti-x" style={{ fontSize:13 }}></i></button>
              </div>
            ))}
            <div style={{ gridColumn:"1/-1" }}><Lbl t="รายละเอียดเพิ่มเติม"/><textarea value={f.detail} onChange={e=>set("detail",e.target.value)} rows={3} placeholder="เช่น คุณสมบัติเด่น อุปกรณ์ในกล่อง เงื่อนไขการรับประกัน" style={{ ...inp, resize:"vertical" }}/></div>
          </div>
        </div>
      )}
      {tab==="license" && (
        <div style={{ padding:"16px 22px", display:"flex", flexDirection:"column", gap:12 }}>
          {f.licenses.length===0 && <div style={{ textAlign:"center", color:T.faint, padding:"22px 0", fontSize:14 }}>ยังไม่มีใบอนุญาต / เอกสาร — กดปุ่มด้านล่างเพื่อเพิ่ม</div>}
          {f.licenses.map((l,i)=>{ const st=licStatus(l); return (
            <div key={i} style={{ border:"1px solid #ede9fe", borderRadius:12, padding:12, background:"#faf8ff", display:"grid", gridTemplateColumns:"1.2fr 1.2fr 1fr 1fr", gap:10 }}>
              <div><Lbl t="ประเภทเอกสาร"/><select value={l.type} onChange={e=>setLic(i,"type",e.target.value)} style={inp}>{LIC_TYPES.map(b=><option key={b}>{b}</option>)}</select></div>
              <div><Lbl t="เลขที่ใบอนุญาต / ทะเบียน"/><input value={l.number||""} onChange={e=>setLic(i,"number",e.target.value)} style={inp}/></div>
              <div><Lbl t="วันที่ออก"/><input type="date" value={l.issued||""} onChange={e=>setLic(i,"issued",e.target.value)} style={inp}/></div>
              <div><Lbl t="วันหมดอายุ"/><input type="date" value={l.expiry||""} onChange={e=>setLic(i,"expiry",e.target.value)} style={inp}/></div>
              <div style={{ gridColumn:"1/3" }}><Lbl t="ผู้รับอนุญาต / หมายเหตุ"/><input value={l.note||""} onChange={e=>setLic(i,"note",e.target.value)} style={inp}/></div>
              <div style={{ gridColumn:"3/5", display:"flex", alignItems:"flex-end", gap:8, flexWrap:"wrap" }}>
                {l.file ? <>
                  <button onClick={()=>window.open(l.file.dataUrl,"_blank")} style={{ border:"1px solid #ddd6fe", background:"white", color:"#6d28d9", borderRadius:8, padding:"8px 12px", fontSize:13, cursor:"pointer", fontFamily:FONT, maxWidth:200, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}><i className="ti ti-file-text"></i> {l.file.name}</button>
                  <button onClick={()=>setLic(i,"file",null)} style={{ border:"none", background:"none", color:"#94a3b8", fontSize:12.5, cursor:"pointer" }}>ลบไฟล์</button>
                </> : <label style={{ border:"1.5px dashed #c4b5fd", background:"white", color:"#6d28d9", borderRadius:8, padding:"8px 12px", fontSize:13, cursor:"pointer" }}><i className="ti ti-upload"></i> แนบไฟล์ (PDF/JPG ≤ 3MB)
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display:"none" }} onChange={e=>{ upFile(i,e.target.files?.[0]); e.target.value=""; }}/></label>}
                {st && <span style={{ fontSize:12.5, fontWeight:700, color:st.color, background:st.bg, borderRadius:20, padding:"3px 10px" }}>{st.label}</span>}
                <button onClick={()=>set("licenses",f.licenses.filter((_,j)=>j!==i))} style={{ marginLeft:"auto", border:"1px solid #fecaca", background:"#fef2f2", color:"#dc2626", borderRadius:8, padding:"7px 10px", cursor:"pointer" }}><i className="ti ti-trash" style={{ fontSize:14 }}></i></button>
              </div>
            </div>); })}
          <button onClick={()=>set("licenses",[...f.licenses,{ type:LIC_TYPES[0], number:"", issued:"", expiry:"", note:"", file:null }])} style={{ alignSelf:"flex-start", border:"1.5px solid #7c4a9e", background:"white", color:"#7c4a9e", borderRadius:22, padding:"8px 20px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:FONT }}>+ เพิ่มใบอนุญาต / เอกสาร</button>
        </div>
      )}
      {err && <div style={{ margin:"0 22px 14px", fontSize:14, color:"#dc2626", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"7px 10px" }}>{err}</div>}
    </ModalShell>
  );
}
function CpapSpecs({ products, setProducts, canEdit }) {
  const [brand, setBrand] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const [delId, setDelId] = useState(null);
  const list = products.filter(p=>(!brand||p.brand===brand) && (!q.trim() || `${p.name} ${p.code} ${p.model} ${p.type} ${(p.licenses||[]).map(l=>l.number).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())));
  const save = p => { setProducts(prev=>prev.some(x=>x.id===p.id)?prev.map(x=>x.id===p.id?p:x):[...prev,p]); setEdit(null); setView(v=>v&&v.id===p.id?p:v); };
  const cnt = b => products.filter(p=>!b||p.brand===b).length;
  const expiring = products.reduce((n,p)=>n+(p.licenses||[]).filter(l=>["soon","expired"].includes(licStatus(l)?.key)).length,0);
  const sel = { padding:"8px 10px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, background:"white", fontFamily:FONT };
  const del = products.find(p=>p.id===delId);
  const chip = (b) => <button key={b||"all"} onClick={()=>setBrand(b)} style={{ padding:"8px 18px", borderRadius:22, border:`1.5px solid ${b?SPEC_BRAND_COLOR[b]:"#7c4a9e"}`, background:brand===b?(b?SPEC_BRAND_COLOR[b]:"#7c4a9e"):"white", color:brand===b?"white":(b?SPEC_BRAND_COLOR[b]:"#7c4a9e"), fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:FONT }}>{b||"ทั้งหมด"} ({cnt(b)})</button>;
  return (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:20, background:T.bg }}>
      {edit && <SpecModal item={edit} onSave={save} onClose={()=>setEdit(null)} takenCodes={products.filter(x=>x.id!==edit.id).map(x=>x.code.toLowerCase())}/>}
      {del && <ModalShell icon="ti-trash" danger title="ลบสินค้านี้?" subtitle={`${del.brand} · ${del.name}`} onClose={()=>setDelId(null)} maxWidth={420}
        footer={<><button onClick={()=>setDelId(null)} style={modalGhostBtn}>ยกเลิก</button><button onClick={()=>{ setProducts(p=>p.filter(x=>x.id!==delId)); setDelId(null); setView(null); }} style={{...modalPrimaryBtn,background:"#dc2626"}}>ลบ</button></>}>
        <div style={{ padding:"14px 20px", fontSize:14, color:T.muted }}>ถ้าเลิกจำหน่ายแล้ว แนะนำให้ติ๊ก "เปิดการใช้งานอยู่" ออกแทนการลบ</div>
      </ModalShell>}
      {view && (()=>{ const p=view, st=prodLicStatus(p); return (
        <ModalShell icon="ti-box" title={p.name} subtitle={`${p.brand} · ${p.code}`} onClose={()=>setView(null)} maxWidth={760}
          footer={canEdit?<><button onClick={()=>setDelId(p.id)} style={{...modalGhostBtn,color:"#dc2626",borderColor:"#fecaca"}}>ลบ</button><button onClick={()=>{ setEdit(p); setView(null); }} style={modalPrimaryBtn}>แก้ไข</button></>:<button onClick={()=>setView(null)} style={modalGhostBtn}>ปิด</button>}>
          <div style={{ display:"grid", gridTemplateColumns:"210px 1fr", gap:20, padding:"16px 22px" }}>
            <div>
              <div style={{ height:170, border:"1px solid #ede9fe", borderRadius:12, background:"#fff", display:"flex", alignItems:"center", justifyContent:"center", overflow:"hidden" }}>
                {p.photo?<img src={p.photo} alt="" style={{ width:"100%", height:"100%", objectFit:"contain" }}/>:<i className="ti ti-photo" style={{ fontSize:48, color:"#ddd6fe" }}></i>}
              </div>
              <div style={{ marginTop:10, display:"flex", gap:6, flexWrap:"wrap" }}>
                <span style={{ fontSize:12.5, fontWeight:700, color:"white", background:SPEC_BRAND_COLOR[p.brand]||"#7c3aed", borderRadius:20, padding:"3px 10px" }}>{p.brand}</span>
                <span style={{ fontSize:12.5, fontWeight:700, color:st.color, background:st.bg, borderRadius:20, padding:"3px 10px" }}>{st.label}</span>
                {p.active===false && <span style={{ fontSize:12.5, fontWeight:700, color:"#64748b", background:"#f1f5f9", borderRadius:20, padding:"3px 10px" }}>เลิกจำหน่าย</span>}
              </div>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              <div style={{ fontSize:13.5, color:T.muted }}>{p.type}{p.model?` · ${p.model}`:""}</div>
              {p.description && <div style={{ fontSize:14.5 }}>{p.description}</div>}
              {(p.specs||[]).length>0 && <div><div style={{ fontSize:14, fontWeight:800, color:"#5b21b6", marginBottom:4 }}>สเปกเครื่อง</div>
                <table style={{ width:"100%", borderCollapse:"collapse" }}><tbody>{p.specs.map((s,i)=><tr key={i}><td style={{ padding:"6px 8px", fontSize:13.5, color:T.muted, width:"42%", borderTop:"1px solid #f1f5f9" }}>{s.label}</td><td style={{ padding:"6px 8px", fontSize:14, fontWeight:600, borderTop:"1px solid #f1f5f9" }}>{s.value||"—"}</td></tr>)}</tbody></table></div>}
              {p.detail && <div style={{ fontSize:14, color:T.muted, whiteSpace:"pre-wrap" }}>{p.detail}</div>}
              <div style={{ fontSize:14, fontWeight:800, color:"#5b21b6", marginTop:4 }}>ใบอนุญาต / เอกสาร</div>
              {(p.licenses||[]).length===0 && <div style={{ fontSize:13.5, color:T.faint }}>ยังไม่มีข้อมูล</div>}
              {(p.licenses||[]).map((l,i)=>{ const s=licStatus(l); return (
                <div key={i} style={{ border:"1px solid #ede9fe", borderRadius:10, padding:"9px 12px", display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                  <div style={{ flex:1, minWidth:180 }}>
                    <div style={{ fontWeight:700, fontSize:14 }}>{l.type}{l.number?` · ${l.number}`:""}</div>
                    <div style={{ fontSize:12.5, color:T.faint }}>ออก {fmtThD(l.issued)} · หมดอายุ {l.expiry?fmtThD(l.expiry):"ไม่มีกำหนด"}{l.note?` · ${l.note}`:""}</div>
                  </div>
                  {s && <span style={{ fontSize:12.5, fontWeight:700, color:s.color, background:s.bg, borderRadius:20, padding:"3px 10px" }}>{s.label}</span>}
                  {l.file && <button onClick={()=>window.open(l.file.dataUrl,"_blank")} style={{ border:"1px solid #ddd6fe", background:"#f5f3ff", color:"#6d28d9", borderRadius:8, padding:"5px 10px", fontSize:13, cursor:"pointer", fontFamily:FONT }}><i className="ti ti-eye"></i> เปิดไฟล์</button>}
                </div>); })}
            </div>
          </div>
        </ModalShell>); })()}
      <div style={{ ...R, gap:10, flexWrap:"wrap", marginBottom:14 }}>
        {chip("")}{SPEC_BRANDS.map(chip)}
        <div style={{ position:"relative", flex:"1 1 220px", marginLeft:6 }}>
          <i className="ti ti-search" style={{ position:"absolute", left:11, top:11, color:"#a78bfa" }}></i>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาชื่อ / รหัส / เลขใบอนุญาต" style={{ ...sel, width:"100%", paddingLeft:32, boxSizing:"border-box" }}/>
        </div>
        {canEdit && <Btn variant="primary" onClick={()=>setEdit({ ...BLANK_SPEC, brand:brand||"ResMed" })}><i className="ti ti-plus" style={{ fontSize:14 }}></i> เพิ่มสินค้า</Btn>}
      </div>
      {expiring>0 && <div style={{ fontSize:13.5, color:"#92400e", background:"#fef9c3", border:"1px solid #fde68a", borderRadius:10, padding:"8px 12px", marginBottom:12 }}>⚠️ มีใบอนุญาต/เอกสาร {expiring} รายการ ที่หมดอายุแล้วหรือจะหมดภายใน 90 วัน</div>}
      {list.length===0 ? <div style={{ textAlign:"center", color:T.faint, padding:50, fontSize:14.5 }}>ยังไม่มีสินค้า{canEdit?" — กด \"เพิ่มสินค้า\" เพื่อเริ่มบันทึก":""}</div> :
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))", gap:14 }}>
        {list.map(p=>{ const st=prodLicStatus(p); return (
          <div key={p.id} onClick={()=>setView(p)} style={{ background:"white", border:"1px solid #ede9fe", borderRadius:14, overflow:"hidden", cursor:"pointer", opacity:p.active===false?.6:1, boxShadow:"0 2px 10px rgba(109,40,217,.06)" }}>
            <div style={{ height:140, background:"#fff", display:"flex", alignItems:"center", justifyContent:"center", borderBottom:"1px solid #f5f3ff", position:"relative" }}>
              {p.photo?<img src={p.photo} alt="" style={{ maxWidth:"100%", maxHeight:"100%", objectFit:"contain" }}/>:<i className="ti ti-photo" style={{ fontSize:40, color:"#ddd6fe" }}></i>}
              <span style={{ position:"absolute", top:8, left:8, fontSize:12, fontWeight:700, color:"white", background:SPEC_BRAND_COLOR[p.brand]||"#7c3aed", borderRadius:20, padding:"2px 10px" }}>{p.brand}</span>
            </div>
            <div style={{ padding:"10px 12px 12px" }}>
              <div style={{ fontWeight:800, fontSize:14.5, color:T.navy }}>{p.name}</div>
              <div style={{ fontSize:12.5, color:T.faint }}>{p.code} · {p.type}</div>
              <div style={{ marginTop:8 }}><span style={{ fontSize:12, fontWeight:700, color:st.color, background:st.bg, borderRadius:20, padding:"2px 9px" }}>{st.label}</span></div>
            </div>
          </div>); })}
      </div>}
    </div>
  );
}

// ── ฐานข้อมูลราคาที่เสนอ (Admin) ──
const PRICE_CATS = ["Sleep Test (PSG)","Home Sleep Test (HST)","CPAP / BiPAP","หน้ากาก (Mask)","อุปกรณ์เสริม / อะไหล่","ค่าบริการ / Service","อื่นๆ"];
const PRICE_UNITS = ["ต่อ case","ต่อเครื่อง","ต่อชิ้น","ต่อชุด","ต่อเดือน","ต่อปี"];
const BLANK_PRICE = { id:"", hospId:"", customer:"", category:PRICE_CATS[0], item:"", brand:"", price:"", unit:"ต่อ case", effective:"", endDate:"", quoteNo:"", note:"" };
const priceStatus = (p) => {
  const t = new Date().toISOString().slice(0,10);
  if(p.effective && p.effective > t) return { key:"future", label:"ยังไม่เริ่มมีผล", color:"#6d28d9", bg:"#ede9fe" };
  if(p.endDate && p.endDate < t) return { key:"expired", label:"สิ้นสุดแล้ว", color:"#64748b", bg:"#f1f5f9" };
  if(p.endDate) { const d = Math.ceil((new Date(p.endDate)-new Date(t))/86400000); if(d<=30) return { key:"soon", label:`ใกล้หมด (${d} วัน)`, color:"#d97706", bg:"#fef9c3" }; }
  return { key:"active", label:"ใช้งานอยู่", color:"#059669", bg:"#d1fae5" };
};
function PriceModal({ item, hospitals, onSave, onClose }) {
  const [f, setF] = useState({ ...BLANK_PRICE, ...item });
  const [err, setErr] = useState("");
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const inp = { width:"100%", padding:"9px 11px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const Lbl = ({t,req}) => <div style={{ fontSize:13, fontWeight:600, color:T.muted, marginBottom:4 }}>{t}{req&&<span style={{color:"#dc2626"}}> *</span>}</div>;
  const fld = (k,lb,o={}) => (<div style={o.full?{gridColumn:"1/-1"}:{}}><Lbl t={lb} req={o.req}/><input type={o.type||"text"} value={f[k]??""} placeholder={o.ph||""} onChange={e=>set(k,e.target.value)} style={inp}/></div>);
  const submit = () => {
    if(!f.hospId && !f.customer.trim()) { setErr("กรุณาเลือก รพ. หรือระบุชื่อลูกค้า"); return; }
    if(!f.item.trim()) { setErr("กรุณากรอกชื่อรายการสินค้า/บริการ"); return; }
    if(f.price==="" || isNaN(Number(f.price))) { setErr("กรุณากรอกราคาเป็นตัวเลข"); return; }
    if(!f.effective) { setErr("กรุณาเลือกวันที่เริ่มมีผล (Effective date)"); return; }
    if(f.endDate && f.endDate < f.effective) { setErr("วันสิ้นสุดต้องไม่ก่อนวันเริ่มมีผล"); return; }
    onSave({ ...f, item:f.item.trim(), price:Number(f.price), id:f.id||("pr"+Date.now()) });
  };
  return (
    <ModalShell icon="ti-receipt-2" title={item.id?"แก้ไขราคาที่เสนอ":"เพิ่มราคาที่เสนอ"} subtitle="ราคาที่เสนอลูกค้า พร้อมช่วงเวลาที่มีผล" onClose={onClose} maxWidth={620}
      footer={<><button onClick={onClose} style={modalGhostBtn}>ยกเลิก</button><button onClick={submit} style={modalPrimaryBtn}>บันทึก</button></>}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, padding:"16px 20px" }}>
        <div style={{ gridColumn:"1/-1" }}>
          <Lbl t="โรงพยาบาล / ลูกค้า" req/>
          <select value={f.hospId} onChange={e=>set("hospId",e.target.value)} style={inp}>
            <option value="">— ลูกค้าอื่น (พิมพ์ชื่อด้านล่าง) —</option>
            {hospitals.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
        {!f.hospId && fld("customer","ชื่อลูกค้า",{full:true,ph:"เช่น คลินิก / บริษัท"})}
        <div><Lbl t="หมวดสินค้า"/><select value={f.category} onChange={e=>set("category",e.target.value)} style={inp}>{PRICE_CATS.map(c=><option key={c}>{c}</option>)}</select></div>
        {fld("item","รายการสินค้า / บริการ",{req:true,ph:"เช่น AirSense 11 AutoSet"})}
        {fld("brand","ยี่ห้อ / รุ่น",{ph:"เช่น ResMed"})}
        {fld("quoteNo","เลขที่ใบเสนอราคา",{ph:"QT-2569-001"})}
        {fld("price","ราคาที่เสนอ (บาท)",{type:"number",req:true})}
        <div><Lbl t="หน่วย"/><select value={f.unit} onChange={e=>set("unit",e.target.value)} style={inp}>{PRICE_UNITS.map(c=><option key={c}>{c}</option>)}</select></div>
        {fld("effective","วันที่เริ่มมีผล (Effective)",{type:"date",req:true})}
        {fld("endDate","วันที่สิ้นสุด (End) — เว้นว่าง = ไม่มีกำหนด",{type:"date"})}
        {fld("note","หมายเหตุ",{full:true})}
        {err && <div style={{ gridColumn:"1/-1", fontSize:14, color:"#dc2626", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"7px 10px" }}>{err}</div>}
      </div>
    </ModalShell>
  );
}
function ManagePrices({ prices, setPrices, hospitals }) {
  const [edit, setEdit] = useState(null);
  const [delId, setDelId] = useState(null);
  const [q, setQ] = useState("");
  const [hf, setHf] = useState("");
  const [sf, setSf] = useState("");
  const nameOf = p => p.hospId ? (hospitals.find(h=>h.id===p.hospId)?.name || p.hospId) : (p.customer||"—");
  const fmtDt = s => { if(!s) return "—"; const d=new Date(s); return isNaN(d)?s:`${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()+543}`; };
  const rows = prices.filter(p=>{
    if(hf && (hf==="__other"?p.hospId:p.hospId!==hf)) return false;
    if(sf && priceStatus(p).key!==sf) return false;
    const s=q.trim().toLowerCase(); return !s || `${nameOf(p)} ${p.item} ${p.brand} ${p.quoteNo} ${p.category}`.toLowerCase().includes(s);
  }).sort((a,b)=>nameOf(a).localeCompare(nameOf(b),"th") || a.item.localeCompare(b.item,"th") || (b.effective||"").localeCompare(a.effective||""));
  const counts = k => prices.filter(p=>priceStatus(p).key===k).length;
  const save = p => {
    setPrices(prev=>{
      let next = prev;
      if(!prev.some(x=>x.id===p.id)) {   // ราคาใหม่ของรายการเดิม → ปิดราคาเก่าที่ยังไม่มีวันสิ้นสุดให้อัตโนมัติ (วันก่อนวันเริ่มมีผล)
        const dayBefore = new Date(new Date(p.effective).getTime()-86400000).toISOString().slice(0,10);
        next = prev.map(x=> (x.hospId===p.hospId && (x.customer||"")===(p.customer||"") && x.item.trim().toLowerCase()===p.item.toLowerCase() && !x.endDate && x.effective<p.effective) ? {...x,endDate:dayBefore} : x);
        return [...next,p];
      }
      return prev.map(x=>x.id===p.id?p:x);
    });
    setEdit(null);
  };
  const exportCsv = () => {
    const h = ["โรงพยาบาล/ลูกค้า","หมวด","รายการ","ยี่ห้อ/รุ่น","ราคา","หน่วย","เริ่มมีผล","สิ้นสุด","สถานะ","เลขที่ใบเสนอราคา","หมายเหตุ"];
    const esc = v => `"${String(v??"").replace(/"/g,'""')}"`;
    const lines = [h.map(esc).join(",")].concat(rows.map(p=>[nameOf(p),p.category,p.item,p.brand,p.price,p.unit,p.effective,p.endDate,priceStatus(p).label,p.quoteNo,p.note].map(esc).join(",")));
    const blob = new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"});
    const a = document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="3N-ฐานข้อมูลราคา.csv"; a.click();
  };
  const sel = { padding:"8px 10px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, background:"white", fontFamily:FONT };
  const th = { textAlign:"left", padding:"10px 12px", fontSize:12.5, color:"#6d28d9", fontWeight:800, whiteSpace:"nowrap", background:"#f5f3ff" };
  const td = { padding:"10px 12px", fontSize:14, borderTop:"1px solid #f1f5f9", verticalAlign:"top" };
  const del = prices.find(p=>p.id===delId);
  return (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:20, background:T.bg }}>
      {edit && <PriceModal item={edit} hospitals={hospitals} onSave={save} onClose={()=>setEdit(null)}/>}
      {del && <ModalShell icon="ti-trash" danger title="ลบรายการราคา?" subtitle={`${nameOf(del)} · ${del.item}`} onClose={()=>setDelId(null)} maxWidth={420}
        footer={<><button onClick={()=>setDelId(null)} style={modalGhostBtn}>ยกเลิก</button><button onClick={()=>{ setPrices(p=>p.filter(x=>x.id!==delId)); setDelId(null); }} style={{...modalPrimaryBtn,background:"#dc2626"}}>ลบ</button></>}>
        <div style={{ padding:"14px 20px", fontSize:14, color:T.muted }}>ถ้าราคานี้หมดอายุแล้ว แนะนำให้เก็บไว้เป็นประวัติ — ตั้งวันสิ้นสุดแทนการลบ</div>
      </ModalShell>}
      <div style={{ ...R, gap:10, flexWrap:"wrap", marginBottom:14 }}>
        <div style={{ position:"relative", flex:"1 1 240px" }}>
          <i className="ti ti-search" style={{ position:"absolute", left:11, top:11, color:"#a78bfa" }}></i>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหา รพ. / สินค้า / เลขที่ใบเสนอราคา" style={{ ...sel, width:"100%", paddingLeft:32, boxSizing:"border-box" }}/>
        </div>
        <select value={hf} onChange={e=>setHf(e.target.value)} style={sel}>
          <option value="">ทุกโรงพยาบาล</option>
          {hospitals.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
          <option value="__other">ลูกค้าอื่น</option>
        </select>
        <select value={sf} onChange={e=>setSf(e.target.value)} style={sel}>
          <option value="">ทุกสถานะ</option>
          <option value="active">ใช้งานอยู่ ({counts("active")})</option>
          <option value="soon">ใกล้หมด ({counts("soon")})</option>
          <option value="future">ยังไม่เริ่มมีผล ({counts("future")})</option>
          <option value="expired">สิ้นสุดแล้ว ({counts("expired")})</option>
        </select>
        <Btn variant="outline" onClick={exportCsv}><i className="ti ti-download" style={{ fontSize:14 }}></i> ส่งออก CSV</Btn>
        <Btn variant="primary" onClick={()=>setEdit({ ...BLANK_PRICE, effective:new Date().toISOString().slice(0,10) })}><i className="ti ti-plus" style={{ fontSize:14 }}></i> เพิ่มราคา</Btn>
      </div>
      <div style={{ fontSize:13, color:T.muted, marginBottom:10 }}>เมื่อเพิ่มราคาใหม่ของรายการเดิม ระบบจะตั้งวันสิ้นสุดให้ราคาเก่าอัตโนมัติ (วันก่อนวันเริ่มมีผลของราคาใหม่) · ข้อมูลนี้เห็นเฉพาะเจ้าหน้าที่ 3N ไม่แสดงให้ รพ.</div>
      <div style={{ background:"white", border:"1px solid #ede9fe", borderRadius:14, overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", minWidth:980 }}>
          <thead><tr>
            <th style={th}>โรงพยาบาล / ลูกค้า</th><th style={th}>รายการ</th><th style={{...th,textAlign:"right"}}>ราคาที่เสนอ</th>
            <th style={th}>เริ่มมีผล</th><th style={th}>สิ้นสุด</th><th style={th}>สถานะ</th><th style={th}>ใบเสนอราคา</th><th style={th}></th>
          </tr></thead>
          <tbody>
            {rows.length===0 && <tr><td colSpan={8} style={{ ...td, textAlign:"center", color:T.faint, padding:30 }}>ยังไม่มีข้อมูลราคา — กด "เพิ่มราคา" เพื่อเริ่มบันทึก</td></tr>}
            {rows.map(p=>{ const st=priceStatus(p); return (
              <tr key={p.id} style={{ opacity:st.key==="expired"?.7:1 }}>
                <td style={{ ...td, fontWeight:700, color:T.navy }}>{nameOf(p)}</td>
                <td style={td}><div style={{ fontWeight:600 }}>{p.item}</div><div style={{ fontSize:12.5, color:T.faint }}>{p.category}{p.brand?` · ${p.brand}`:""}</div>{p.note && <div style={{ fontSize:12.5, color:T.muted }}>{p.note}</div>}</td>
                <td style={{ ...td, textAlign:"right", whiteSpace:"nowrap" }}><b>{Number(p.price).toLocaleString()}</b> ฿<div style={{ fontSize:12, color:T.faint }}>{p.unit}</div></td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>{fmtDt(p.effective)}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>{p.endDate?fmtDt(p.endDate):"ไม่มีกำหนด"}</td>
                <td style={td}><span style={{ fontSize:12.5, fontWeight:700, color:st.color, background:st.bg, borderRadius:20, padding:"3px 10px", whiteSpace:"nowrap" }}>{st.label}</span></td>
                <td style={td}>{p.quoteNo||"—"}</td>
                <td style={{ ...td, whiteSpace:"nowrap" }}>
                  <button onClick={()=>setEdit(p)} style={{ border:"1px solid #e2e8f0", background:"white", borderRadius:8, padding:"5px 9px", cursor:"pointer", marginRight:6 }}><i className="ti ti-pencil" style={{ fontSize:14 }}></i></button>
                  <button onClick={()=>setEdit({ ...p, id:"", effective:new Date().toISOString().slice(0,10), endDate:"", quoteNo:"" })} title="เสนอราคาใหม่จากรายการนี้" style={{ border:"1px solid #ddd6fe", background:"#f5f3ff", color:"#6d28d9", borderRadius:8, padding:"5px 9px", cursor:"pointer", marginRight:6 }}><i className="ti ti-copy-plus" style={{ fontSize:14 }}></i></button>
                  <button onClick={()=>setDelId(p.id)} style={{ border:"1px solid #fecaca", background:"#fef2f2", color:"#dc2626", borderRadius:8, padding:"5px 9px", cursor:"pointer" }}><i className="ti ti-trash" style={{ fontSize:14 }}></i></button>
                </td>
              </tr>); })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ManageDoctors({ doctors, setDoctors, appts }) {
  const now0 = new Date();
  const [cy, setCy] = useState({ y:now0.getFullYear(), m:now0.getMonth() });   // รอบบิล: 26 เดือนก่อน – 25 เดือนนี้
  const [showMonthly, setShowMonthly] = useState(true);
  const cycleOf = (dateStr) => { const d = new Date(dateStr); if(isNaN(d)) return null; let y=d.getFullYear(), m=d.getMonth(); if(d.getDate()>=26){ m++; if(m>11){ m=0; y++; } } return y*12+m; };
  const cycKey = cy.y*12+cy.m;
  const feeOf = a => a.sleepReport?.readingFee || feeFor(a.sleepReport?.doctorName, a.paymentType);
  const reads = appts.filter(a=>a.status!=="cancelled" && a.sleepReport?.doctorName && a.sleepReport?.reportDate)
    .map(a=>({ doc:a.sleepReport.doctorName.split(" ว. ")[0].trim(), cyc:cycleOf(a.sleepReport.reportDate), fee:feeOf(a) }));
  const statFor = (docName, key) => { const r = reads.filter(x=>x.doc===docName && x.cyc===key); return { n:r.length, fee:r.reduce((s,x)=>s+x.fee,0) }; };
  const cycLabel = (y,m) => { const pm=(m+11)%12, py=m===0?y-1:y; return `26 ${TMSH[pm]} – 25 ${TMSH[m]} ${y+543}`; };
  const shiftCyc = d => setCy(c=>{ let m=c.m+d, y=c.y; if(m<0){m=11;y--;} if(m>11){m=0;y++;} return {y,m}; });
  const [edit, setEdit] = useState(null);
  const [delId, setDelId] = useState(null);
  const [q, setQ] = useState("");
  const caseCount = d => statFor(d.name, cycKey).n;
  const list = doctors.filter(d=>!q.trim() || `${d.name} ${d.nameTh} ${d.license} ${d.specialty}`.toLowerCase().includes(q.trim().toLowerCase()));
  const save = d => { setDoctors(prev => prev.some(x=>x.id===d.id) ? prev.map(x=>x.id===d.id?d:x) : [...prev,d]); setEdit(null); };
  return (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:20, background:T.bg }}>
      {edit && <DoctorModal doctor={edit} onSave={save} onClose={()=>setEdit(null)} takenNames={doctors.filter(x=>x.id!==edit.id).map(x=>x.name)}/>}
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14, flexWrap:"wrap" }}>
        <div style={{ position:"relative", flex:1, minWidth:200, maxWidth:360 }}>
          <i className="ti ti-search" style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#94a3b8", fontSize:16 }}></i>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาชื่อ / ใบอนุญาต / สาขา" style={{ width:"100%", padding:"10px 12px 10px 36px", border:"1px solid #e2e8f0", borderRadius:10, fontSize:14, fontFamily:FONT, outline:"none", boxSizing:"border-box", background:"white" }}/>
        </div>
        <div style={{ flex:1 }}></div>
        <button onClick={()=>setEdit({ ...BLANK_DOCTOR })} style={{ ...modalPrimaryBtn, flex:"none", padding:"10px 18px" }}>+ เพิ่มแพทย์</button>
      </div>
      <div style={{ background:"white", borderRadius:16, border:"1px solid #ede9fe", padding:"14px 16px", marginBottom:14 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
          <i className="ti ti-calendar-stats" style={{ fontSize:18, color:"#7c3aed" }}></i>
          <div style={{ fontSize:15, fontWeight:800, color:T.navy }}>ค่าอ่านผลรายเดือน</div>
          <div style={{ flex:1 }}></div>
          <button onClick={()=>shiftCyc(-1)} style={{ width:30, height:30, borderRadius:8, border:"1px solid #ddd6fe", background:"#f5f3ff", cursor:"pointer", color:"#6d28d9" }}>‹</button>
          <div style={{ fontSize:14, fontWeight:700, color:"#5b21b6", minWidth:220, textAlign:"center" }}>รอบ {cycLabel(cy.y,cy.m)}</div>
          <button onClick={()=>shiftCyc(1)} style={{ width:30, height:30, borderRadius:8, border:"1px solid #ddd6fe", background:"#f5f3ff", cursor:"pointer", color:"#6d28d9" }}>›</button>
          <button onClick={()=>setShowMonthly(v=>!v)} style={{ padding:"6px 12px", borderRadius:8, border:"1px solid #e2e8f0", background:"white", fontSize:13, cursor:"pointer", fontFamily:FONT, color:T.muted }}>{showMonthly?"ซ่อนตารางทั้งปี":"ดูตารางทั้งปี"}</button>
        </div>
        {showMonthly && (
          <div style={{ overflowX:"auto", marginTop:12 }}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13.5 }}>
              <thead><tr style={{ background:"#f5f3ff", color:"#5b21b6" }}>
                <th style={{ textAlign:"left", padding:"8px 10px", borderRadius:"8px 0 0 8px" }}>รอบบิล ({cy.y+543})</th>
                {doctors.filter(d=>d.active!==false).map(d=><th key={d.id} style={{ textAlign:"right", padding:"8px 10px", whiteSpace:"nowrap" }}>{d.name.split(",")[0].split(" ")[0]}</th>)}
                <th style={{ textAlign:"right", padding:"8px 10px", borderRadius:"0 8px 8px 0" }}>รวม (บาท)</th>
              </tr></thead>
              <tbody>
                {Array.from({length:12},(_,m)=>m).map(m=>{
                  const key = cy.y*12+m; const act = doctors.filter(d=>d.active!==false);
                  const cells = act.map(d=>statFor(d.name,key)); const totF = cells.reduce((s,c)=>s+c.fee,0), totN = cells.reduce((s,c)=>s+c.n,0);
                  const cur = m===cy.m;
                  return (
                    <tr key={m} onClick={()=>setCy(c=>({...c,m}))} style={{ cursor:"pointer", background:cur?"#faf5ff":"transparent", borderBottom:"1px solid #f1ecfb" }}>
                      <td style={{ padding:"7px 10px", fontWeight:cur?800:500, color:cur?"#6d28d9":T.ink2 }}>{TMF[m]}</td>
                      {cells.map((c,i)=><td key={i} style={{ padding:"7px 10px", textAlign:"right", color:c.n?T.ink:T.ghost }}>{c.n?`${c.n} case · ${c.fee.toLocaleString()}`:"–"}</td>)}
                      <td style={{ padding:"7px 10px", textAlign:"right", fontWeight:700, color:totF?"#059669":T.ghost }}>{totF?`${totN} case · ${totF.toLocaleString()}`:"–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div style={{ fontSize:12, color:T.faint, marginTop:6 }}>นับตาม "วันที่อ่านผล" ในรอบบิล 26–25 · คลิกแถวเพื่อดูรอบนั้นในการ์ดด้านล่าง</div>
          </div>
        )}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(340px,1fr))", gap:14 }}>
        {list.map(d=>{
          const n = caseCount(d);
          const fe = PAYMENT_TYPES.map(pt=>({pt, fee:feeFor(`${d.name} ${d.license}`, pt.key), custom:d.fees?.[pt.key]!==undefined}));
          return (
            <div key={d.id} style={{ background:"white", borderRadius:16, border:"1px solid #ede9fe", padding:16, boxShadow:"0 8px 22px -14px rgba(76,29,149,.35)", opacity:d.active===false?.6:1 }}>
              <div style={{ display:"flex", gap:13, alignItems:"center" }}>
                <div style={{ width:64, height:64, borderRadius:"50%", overflow:"hidden", border:"2.5px solid #7c3aed", background:"#f5f3ff", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  {d.photo ? <img src={d.photo} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <i className="ti ti-stethoscope" style={{ fontSize:28, color:"#a78bfa" }}></i>}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:15, fontWeight:800, color:T.navy }}>{d.name}</div>
                  {d.nameTh && <div style={{ fontSize:13, color:T.ink2 }}>{d.nameTh}</div>}
                  <div style={{ fontSize:13, color:"#7c3aed", fontWeight:600 }}>{d.license}</div>
                </div>
                <span style={{ fontSize:12, fontWeight:700, padding:"3px 10px", borderRadius:999, background:d.active===false?"#f1f5f9":"#d1fae5", color:d.active===false?"#94a3b8":"#059669" }}>{d.active===false?"ปิด":"ใช้งาน"}</span>
              </div>
              {(d.specialty||d.affiliation||d.phone||d.email) && (
                <div style={{ marginTop:10, fontSize:13, color:T.muted, display:"flex", flexDirection:"column", gap:3 }}>
                  {d.specialty && <div><i className="ti ti-certificate" style={{marginRight:6}}></i>{d.specialty}</div>}
                  {d.affiliation && <div><i className="ti ti-building-hospital" style={{marginRight:6}}></i>{d.affiliation}</div>}
                  {d.phone && <div><i className="ti ti-phone" style={{marginRight:6}}></i>{d.phone}</div>}
                  {d.email && <div><i className="ti ti-mail" style={{marginRight:6}}></i>{d.email}</div>}
                </div>
              )}
              <div style={{ marginTop:10, display:"flex", flexWrap:"wrap", gap:5 }}>
                {fe.map(({pt,fee,custom})=>(
                  <span key={pt.key} style={{ fontSize:12, padding:"3px 8px", borderRadius:7, background:pt.bg, color:pt.color, fontWeight:600, outline:custom?"1.5px solid #7c3aed":"none" }}>{pt.short} {fee.toLocaleString()}</span>
                ))}
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:12, paddingTop:10, borderTop:"1px solid #f1ecfb" }}>
                <span style={{ fontSize:13, color:T.muted, flex:1 }}>รอบนี้อ่านผล <b style={{ color:T.navy }}>{n}</b> case · <b style={{ color:"#059669" }}>{statFor(d.name,cycKey).fee.toLocaleString()}</b> บาท</span>
                <button onClick={()=>setEdit(d)} style={{ padding:"6px 14px", borderRadius:9, border:"1px solid #ddd6fe", background:"#f5f3ff", color:"#6d28d9", fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:FONT }}>แก้ไข</button>
                {delId===d.id
                  ? <button onClick={()=>{ setDoctors(prev=>prev.filter(x=>x.id!==d.id)); setDelId(null); }} style={{ padding:"6px 12px", borderRadius:9, border:"none", background:"#dc2626", color:"white", fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:FONT }}>ยืนยันลบ</button>
                  : <button onClick={()=>{ setDelId(d.id); setTimeout(()=>setDelId(x=>x===d.id?null:x),3500); }} style={{ padding:"6px 10px", borderRadius:9, border:"1px solid #fecaca", background:"white", color:"#dc2626", fontSize:13, cursor:"pointer", fontFamily:FONT }}><i className="ti ti-trash"></i></button>}
              </div>
            </div>
          );
        })}
      </div>
      {list.length===0 && <div style={{ textAlign:"center", color:T.faint, padding:40 }}>ไม่พบแพทย์</div>}
      <div style={{ marginTop:14, fontSize:12.5, color:T.muted }}>ℹ️ ค่าอ่านผลที่บันทึกใน Sleep Report แล้วจะไม่เปลี่ยนย้อนหลัง · ถ้าแก้ชื่อแพทย์ รายงานเก่าจะยังแสดงชื่อเดิม แนะนำให้ "ปิดใช้งาน" แทนการลบ</div>
    </div>
  );
}

function ManageHospitals({ hospitals,setHospitals }) {
  const [adding,setAdding] = useState(false);
  const [editPriceId, setEditPriceId] = useState(null);
  const [editPinId,   setEditPinId]   = useState(null);
  const [pinVal,      setPinVal]       = useState("");
  const [priceVal, setPriceVal] = useState(5800);
  const [form,setForm] = useState({ name:"",short:"",city:"",type:"private_ins",cap:2,psgPrice:5800,cpapOnly:false });
  const setF = upd => setForm(f=>({...f,...upd}));
  const [contractId, setContractId] = useState(null); // รพ. ที่กำลังแก้สัญญา
  const [contractForm, setContractForm] = useState({ startDate:"", endDate:"", contractFile:null, quotationFile:null });

  const fmtD = s => { if(!s) return "—"; const d=new Date(s); if(isNaN(d.getTime()))return s; return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()+543}`; };

  const daysLeft = endDate => {
    if(!endDate) return null;
    const diff = Math.ceil((new Date(endDate)-new Date())/86400000);
    return diff;
  };
  const contractStatus = h => {
    if(!h.contractEnd) return null;
    const d = daysLeft(h.contractEnd);
    if(d < 0)  return { label:"หมดสัญญาแล้ว", color:"#dc2626", bg:"#fef2f2" };
    if(d <= 30) return { label:`หมด ${d} วัน`, color:"#d97706", bg:"#fef9c3" };
    if(d <= 90) return { label:`เหลือ ${d} วัน`, color:"#059669", bg:"#d1fae5" };
    return { label:`เหลือ ${d} วัน`, color:"#0891b2", bg:"#e0f2fe" };
  };

  const openContract = h => {
    setContractId(h.id);
    setContractForm({ startDate:h.contractStart||"", endDate:h.contractEnd||"", contractFile:h.contractFile||null, quotationFile:h.quotationFile||null });
  };
  const saveContract = () => {
    setHospitals(p=>p.map(h=>h.id===contractId?{...h,contractStart:contractForm.startDate,contractEnd:contractForm.endDate,contractFile:contractForm.contractFile,quotationFile:contractForm.quotationFile}:h));
    setContractId(null);
  };
  const handleFileUpload = (field, e) => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => setContractForm(f=>({...f,[field]:{name:file.name,size:file.size,dataUrl:ev.target.result,uploadedAt:new Date().toISOString()}}));
    reader.readAsDataURL(file);
  };

  const add = () => {
    if(!form.name.trim()) return;
    const isCpapOnly = form.cpapOnly;
    setHospitals(p=>[...p,{
      id:"h"+Date.now(),
      name:form.name.trim(),
      short:form.short.trim()||form.name.split(" ").slice(-1)[0],
      city:form.city.trim(),
      type:form.type,
      cap:isCpapOnly?0:Number(form.cap)||2,
      psgPrice:isCpapOnly?0:Number(form.psgPrice)||5800,
      cpapOnly:isCpapOnly,
    }]);
    setForm({ name:"",short:"",city:"",type:"private_ins",cap:2,psgPrice:5800,cpapOnly:false });
    setAdding(false);
  };
  const savePrice = (id) => {
    setHospitals(p=>p.map(h=>h.id===id?{...h,psgPrice:Number(priceVal)||5800}:h));
    setEditPriceId(null);
  };
  const toggleCpapOnly = (id) => {
    setHospitals(p=>p.map(h=>{
      if(h.id!==id) return h;
      const now = !h.cpapOnly;
      return {...h,cpapOnly:now,cap:now?0:h.cap||2,psgPrice:now?0:h.psgPrice||5800};
    }));
  };

  const sleepHosps = hospitals.filter(h=>!h.cpapOnly);
  const cpapHosps  = hospitals.filter(h=>h.cpapOnly);

  // Contract modal
  if(contractId) {
    const h = hospitals.find(x=>x.id===contractId);
    return (
      <div style={{ padding:20,...FL,gap:14,overflowY:"auto",paddingBottom:40 }}>
        <div style={{ ...R,gap:10 }}>
          <button onClick={()=>setContractId(null)} style={{ padding:"7px 14px",fontSize:14,fontWeight:600,border:`1px solid ${T.line}`,borderRadius:9,background:T.surf,color:T.muted,cursor:"pointer",...R,gap:5 }}>
            <i className="ti ti-arrow-left" style={{ fontSize:14 }}></i> กลับ
          </button>
          <div>
            <div style={{ fontSize:16,fontWeight:800,color:T.navy }}>{h?.name}</div>
            <div style={{ fontSize:13,color:T.muted }}>จัดการสัญญาและใบเสนอราคา</div>
          </div>
        </div>

        {/* Contract dates */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:16,...FL,gap:12 }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,...R,gap:7 }}>
            <i className="ti ti-file-text" style={{ fontSize:16,color:T.blue }}></i> วันที่สัญญา
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
            <div>
              <div style={{ fontSize:13,color:T.muted,marginBottom:5,fontWeight:600 }}>📅 วันเริ่มสัญญา</div>
              <input type="date" value={contractForm.startDate} onChange={e=>setContractForm(f=>({...f,startDate:e.target.value}))}
                style={{ width:"100%",padding:"9px 12px",fontSize:14,border:`1px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink,boxSizing:"border-box",fontFamily:FONT }}/>
              {contractForm.startDate && <div style={{ fontSize:13,color:T.muted,marginTop:4 }}>{fmtD(contractForm.startDate)}</div>}
            </div>
            <div>
              <div style={{ fontSize:13,color:T.muted,marginBottom:5,fontWeight:600 }}>📅 วันหมดสัญญา</div>
              <input type="date" value={contractForm.endDate} onChange={e=>setContractForm(f=>({...f,endDate:e.target.value}))}
                style={{ width:"100%",padding:"9px 12px",fontSize:14,border:`1px solid ${daysLeft(contractForm.endDate)<=30?"#f59e0b":T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink,boxSizing:"border-box",fontFamily:FONT }}/>
              {contractForm.endDate && (()=>{ const st=contractStatus({contractEnd:contractForm.endDate}); return st?<div style={{ fontSize:13,fontWeight:700,color:st.color,marginTop:4,padding:"2px 8px",background:st.bg,borderRadius:6,display:"inline-block" }}>{st.label}</div>:null; })()}
            </div>
          </div>
        </div>

        {/* Contract file */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:16,...FL,gap:10 }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,...R,gap:7 }}>
            <i className="ti ti-contract" style={{ fontSize:16,color:"#7c3aed" }}></i> ไฟล์สัญญา
          </div>
          {contractForm.contractFile ? (
            <div style={{ padding:"11px 14px",background:"#f5f3ff",borderRadius:11,border:"1px solid #ddd6fe",...R,gap:10 }}>
              <i className="ti ti-file-text" style={{ fontSize:22,color:"#7c3aed" }}></i>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14,fontWeight:700,color:"#5b21b6" }}>{contractForm.contractFile.name}</div>
                <div style={{ fontSize:12,color:T.faint }}>{(contractForm.contractFile.size/1024).toFixed(0)} KB · อัปโหลด {fmtD(contractForm.contractFile.uploadedAt?.split("T")[0])}</div>
              </div>
              <button onClick={()=>window.open(contractForm.contractFile.dataUrl,"_blank")}
                style={{ padding:"5px 12px",fontSize:13,fontWeight:700,borderRadius:8,background:"#7c3aed",color:"white",border:"none",cursor:"pointer",...R,gap:4 }}>
                <i className="ti ti-eye" style={{ fontSize:13 }}></i> ดู
              </button>
              <button onClick={()=>setContractForm(f=>({...f,contractFile:null}))}
                style={{ padding:"5px 10px",fontSize:13,borderRadius:8,background:"#fef2f2",color:T.red,border:"1px solid #fecaca",cursor:"pointer" }}>
                <i className="ti ti-trash" style={{ fontSize:13 }}></i>
              </button>
            </div>
          ) : (
            <label style={{ padding:"18px",borderRadius:11,border:"2px dashed #ddd6fe",background:"#fafaff",display:"flex",flexDirection:"column",alignItems:"center",gap:8,cursor:"pointer" }}>
              <i className="ti ti-upload" style={{ fontSize:24,color:"#a78bfa" }}></i>
              <div style={{ fontSize:14,color:"#7c3aed",fontWeight:600 }}>คลิกเพื่ออัปโหลดสัญญา</div>
              <div style={{ fontSize:12,color:T.faint }}>PDF, JPG, PNG (ไม่เกิน 5MB)</div>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>handleFileUpload("contractFile",e)} style={{ display:"none" }}/>
            </label>
          )}
        </div>

        {/* Quotation file */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:16,...FL,gap:10 }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,...R,gap:7 }}>
            <i className="ti ti-receipt" style={{ fontSize:16,color:"#059669" }}></i> ใบเสนอราคา
          </div>
          {contractForm.quotationFile ? (
            <div style={{ padding:"11px 14px",background:"#f0fdf4",borderRadius:11,border:"1px solid #86efac",...R,gap:10 }}>
              <i className="ti ti-file-invoice" style={{ fontSize:22,color:"#059669" }}></i>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14,fontWeight:700,color:"#166534" }}>{contractForm.quotationFile.name}</div>
                <div style={{ fontSize:12,color:T.faint }}>{(contractForm.quotationFile.size/1024).toFixed(0)} KB · อัปโหลด {fmtD(contractForm.quotationFile.uploadedAt?.split("T")[0])}</div>
              </div>
              <button onClick={()=>window.open(contractForm.quotationFile.dataUrl,"_blank")}
                style={{ padding:"5px 12px",fontSize:13,fontWeight:700,borderRadius:8,background:"#059669",color:"white",border:"none",cursor:"pointer",...R,gap:4 }}>
                <i className="ti ti-eye" style={{ fontSize:13 }}></i> ดู
              </button>
              <button onClick={()=>setContractForm(f=>({...f,quotationFile:null}))}
                style={{ padding:"5px 10px",fontSize:13,borderRadius:8,background:"#fef2f2",color:T.red,border:"1px solid #fecaca",cursor:"pointer" }}>
                <i className="ti ti-trash" style={{ fontSize:13 }}></i>
              </button>
            </div>
          ) : (
            <label style={{ padding:"18px",borderRadius:11,border:"2px dashed #86efac",background:"#f0fdf4",display:"flex",flexDirection:"column",alignItems:"center",gap:8,cursor:"pointer" }}>
              <i className="ti ti-upload" style={{ fontSize:24,color:"#34d399" }}></i>
              <div style={{ fontSize:14,color:"#059669",fontWeight:600 }}>คลิกเพื่ออัปโหลดใบเสนอราคา</div>
              <div style={{ fontSize:12,color:T.faint }}>PDF, JPG, PNG (ไม่เกิน 5MB)</div>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>handleFileUpload("quotationFile",e)} style={{ display:"none" }}/>
            </label>
          )}
        </div>

        <div style={{ ...R,gap:10 }}>
          <Btn variant="primary" onClick={saveContract}><i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึกสัญญา</Btn>
          <Btn variant="outline" onClick={()=>setContractId(null)}>ยกเลิก</Btn>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:20,...FL,gap:14,overflowY:"auto",paddingBottom:40 }}>
      <div style={{ ...R,justifyContent:"space-between" }}>
        <div>
          <div style={{ fontSize:16,fontWeight:700,color:T.navy }}>โรงพยาบาลในระบบ ({hospitals.length})</div>
          <div style={{ fontSize:13,color:T.faint,marginTop:2 }}>แบ่งเป็น Sleep Test และ CPAP-only</div>
        </div>
        <Btn variant="primary" small onClick={()=>setAdding(a=>!a)}><i className="ti ti-plus" style={{ fontSize:14 }}></i> เพิ่ม รพ.</Btn>
      </div>

      {/* Add form */}
      {adding && (
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:16,...FL,gap:10 }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.ink }}>เพิ่มโรงพยาบาลใหม่</div>

          {/* CPAP-only toggle — ตัวเลือกสำคัญ */}
          <div style={{ padding:"11px 14px",borderRadius:11,border:`2px solid ${form.cpapOnly?"#7c3aed":"#e2e8f0"}`,background:form.cpapOnly?"#f5f3ff":"#f8fafc",cursor:"pointer",display:"flex",alignItems:"center",gap:12 }}
            onClick={()=>setF({cpapOnly:!form.cpapOnly})}>
            <div style={{ width:44,height:24,borderRadius:12,background:form.cpapOnly?"#7c3aed":"#e2e8f0",position:"relative",transition:"background .15s",flexShrink:0 }}>
              <div style={{ width:20,height:20,borderRadius:"50%",background:"white",position:"absolute",top:2,left:form.cpapOnly?22:2,transition:"left .15s",boxShadow:"0 1px 3px rgba(0,0,0,.2)" }}/>
            </div>
            <div>
              <div style={{ fontSize:14,fontWeight:700,color:form.cpapOnly?"#7c3aed":T.ink }}>
                {form.cpapOnly?"🏥 CPAP-only — ไม่ทำ Sleep Test":"🛌 Sleep Test + CPAP (ปกติ)"}
              </div>
              <div style={{ fontSize:13,color:form.cpapOnly?"#7c3aed":T.faint,marginTop:2 }}>
                {form.cpapOnly?"ขายและทดลองเครื่อง CPAP เท่านั้น — ไม่มี PSG / capacity":"รพ. ทำ Sleep Test ปกติ มี capacity และราคา PSG"}
              </div>
            </div>
          </div>

          {/* Basic info */}
          {[["name","ชื่อเต็ม เช่น รพ. จุฬาลงกรณ์"],["short","ชื่อย่อ"],["city","จังหวัด"]].map(([k,ph])=>(
            <input key={k} value={form[k]} onChange={e=>setF({[k]:e.target.value})} placeholder={ph}
              style={{ padding:"9px 12px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink }}/>
          ))}
          <select value={form.type} onChange={e=>setF({type:e.target.value})}
            style={{ padding:"9px 12px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,background:T.surf,color:T.ink }}>
            {Object.entries(HOSP_TYPE_LABEL).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>

          {/* Capacity + PSG price — hide for cpapOnly */}
          {!form.cpapOnly && (
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10 }}>
              <div>
                <div style={{ fontSize:13,color:T.muted,marginBottom:4 }}>Capacity/วัน</div>
                <select value={form.cap} onChange={e=>setF({cap:Number(e.target.value)})}
                  style={{ width:"100%",padding:"8px 10px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,background:T.surf,color:T.ink }}>
                  <option value={1}>1 คน/วัน</option><option value={2}>2 คน/วัน</option><option value={3}>3 คน/วัน</option>
                </select>
              </div>
              <div>
                <div style={{ fontSize:13,color:T.muted,marginBottom:4 }}>ราคาตรวจ PSG (บาท)</div>
                <input type="number" value={form.psgPrice} onChange={e=>setF({psgPrice:e.target.value})}
                  style={{ width:"100%",padding:"8px 12px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink,boxSizing:"border-box" }}/>
              </div>
            </div>
          )}

          <div style={{ ...R,gap:8 }}>
            <Btn variant="primary" small onClick={add} disabled={!form.name.trim()}>
              <i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก
            </Btn>
            <Btn variant="outline" small onClick={()=>setAdding(false)}>ยกเลิก</Btn>
          </div>
        </div>
      )}

      {/* ── Sleep Test hospitals ── */}
      {sleepHosps.length>0 && (
        <div>
          <div style={{ fontSize:14,fontWeight:700,color:T.muted,marginBottom:8,display:"flex",alignItems:"center",gap:6 }}>
            <i className="ti ti-moon" style={{ fontSize:14 }}></i>Sleep Test + CPAP ({sleepHosps.length} แห่ง)
          </div>
          <div style={{ ...FL,gap:7 }}>
            {sleepHosps.map(h=>{ const c=hc(h.id,hospitals); const isEdit=editPriceId===h.id; return (
              <div key={h.id} style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:12 }}>
                <div style={{ ...R,gap:12,padding:"11px 14px" }}>
                  <div style={{ width:34,height:34,borderRadius:9,background:c.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                    <i className="ti ti-building-hospital" style={{ fontSize:17,color:c.text }}></i>
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14,fontWeight:600,color:T.ink,display:"flex",alignItems:"center",gap:8 }}>
                      {h.name}
                      {h.pin
                        ? <span style={{ fontSize:12,fontWeight:700,color:"#7c3aed",background:"#ede9fe",padding:"2px 8px",borderRadius:6,display:"flex",alignItems:"center",gap:3 }}>
                            <i className="ti ti-lock" style={{fontSize:12}}></i>PIN ✓
                          </span>
                        : <span style={{ fontSize:12,color:"#94a3b8",background:"#f1f5f9",padding:"2px 8px",borderRadius:6 }}>ไม่มี PIN</span>
                      }
                    </div>
                    <div style={{ fontSize:13,color:T.faint,display:"flex",alignItems:"center",gap:8 }}>
                      {h.city&&`${h.city} · `}{HOSP_TYPE_LABEL[h.type]} · cap {h.cap}/วัน
                      {h.contractEnd && (()=>{ const st=contractStatus(h); return st?<span style={{ fontSize:12,fontWeight:700,color:st.color,background:st.bg,padding:"1px 7px",borderRadius:6 }}>{st.label}</span>:null; })()}
                    </div>
                    {h.contractStart && <div style={{ fontSize:12,color:T.faint }}>สัญญา: {fmtD(h.contractStart)} — {fmtD(h.contractEnd)}</div>}
                  </div>
                  <div style={{ textAlign:"center",padding:"5px 11px",background:"#fef9c3",borderRadius:9,border:"0.5px solid #fde68a" }}>
                    <div style={{ fontSize:14,fontWeight:800,color:"#92400e" }}>{(h.psgPrice||5800).toLocaleString()}</div>
                    <div style={{ fontSize:11,color:"#92400e",opacity:.7 }}>บาท/case</div>
                  </div>
                  <button onClick={()=>{ setEditPriceId(isEdit?null:h.id); setPriceVal(h.psgPrice||5800); }}
                    style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:`1px solid ${isEdit?"#6d28d9":"#e2e8f0"}`,borderRadius:8,background:isEdit?T.blueL:"white",color:isEdit?T.blue:"#475569",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-currency-baht" style={{fontSize:14}}></i>แก้ราคา PSG
                  </button>
                  <button onClick={()=>openContract(h)}
                    style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:`1px solid ${h.contractEnd?"#e2e8f0":"#fde68a"}`,borderRadius:8,background:h.contractEnd?"white":"#fef9c3",color:h.contractEnd?"#475569":"#92400e",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-file-text" style={{fontSize:14}}></i>สัญญา
                  </button>
                  <button onClick={()=>{ if(window.confirm(`ลบ "${h.name}" ออกจากระบบ?`)) setHospitals(p=>p.filter(x=>x.id!==h.id)); }}
                    style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:"1px solid #fecaca",borderRadius:8,background:"#fef2f2",color:"#dc2626",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-trash" style={{fontSize:14}}></i>ลบ
                  </button>
                </div>
                {isEdit && (
                  <div style={{ padding:"11px 14px",borderTop:"0.5px solid #fde68a",background:"#fffbeb",...R,gap:10,alignItems:"flex-end" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13,fontWeight:600,color:"#92400e",marginBottom:5 }}>ราคาตรวจ PSG ต่อ case (บาท)</div>
                      <input type="number" value={priceVal} onChange={e=>setPriceVal(e.target.value)}
                        style={{ width:"100%",padding:"9px 12px",fontSize:17,fontWeight:700,border:"1.5px solid #f59e0b",borderRadius:9,outline:"none",background:"white",color:"#92400e",fontFamily:FONT,boxSizing:"border-box" }}/>
                    </div>
                    <Btn variant="primary" small onClick={()=>savePrice(h.id)}><i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก</Btn>
                    <Btn variant="outline" small onClick={()=>setEditPriceId(null)}>ยกเลิก</Btn>
                  </div>
                )}
                {/* PIN button row — แยกออกมาให้เห็นชัด */}
                <div style={{ padding:"8px 14px",borderTop:"0.5px solid #f1f5f9",display:"flex",alignItems:"center",gap:8,background:"#fafbff" }}>
                  <i className="ti ti-lock" style={{ fontSize:14,color:"#7c3aed" }}></i>
                  <span style={{ fontSize:13,color:"#64748b",flex:1 }}>
                    PIN Login:{" "}
                    <strong style={{ color:"#7c3aed" }}>{h.pin ? "●".repeat(h.pin.length)+" (เปลี่ยนแล้ว)" : "เก็บอย่างปลอดภัยบน Cloud — กด \"เปลี่ยน PIN\" เพื่อตั้งใหม่ (6 หลัก)"}</strong>
                  </span>
                  <button onClick={()=>{ setEditPinId(editPinId===h.id?null:h.id); setPinVal(h.pin||""); setEditPriceId(null); }}
                    style={{ padding:"5px 14px",fontSize:13,fontWeight:700,border:`1.5px solid ${editPinId===h.id?"#7c3aed":"#a78bfa"}`,borderRadius:8,background:editPinId===h.id?"#7c3aed":"#ede9fe",color:editPinId===h.id?"white":"#7c3aed",cursor:"pointer",display:"flex",alignItems:"center",gap:5,fontFamily:FONT }}>
                    <i className="ti ti-lock" style={{fontSize:14}}></i>
                    เปลี่ยน PIN
                  </button>
                  {false && (
                    <button onClick={()=>{ setHospitals(p=>p.map(x=>x.id===h.id?{...x,pin:""}:x)); }}
                      style={{ padding:"5px 10px",fontSize:13,fontWeight:600,border:"1px solid #fecaca",borderRadius:8,background:"white",color:"#dc2626",cursor:"pointer",display:"flex",alignItems:"center",gap:4,fontFamily:FONT }}>
                      <i className="ti ti-lock-open" style={{fontSize:14}}></i>ลบ PIN
                    </button>
                  )}
                </div>
                {editPinId===h.id && (
                  <div style={{ padding:"12px 14px",borderTop:"0.5px solid #ddd6fe",background:"#faf5ff",...R,gap:10,alignItems:"flex-end" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13,fontWeight:600,color:"#7c3aed",marginBottom:5 }}>
                        PIN เข้าสู่ระบบ (4-6 หลัก) — เว้นว่าง = ไม่ต้อง PIN
                      </div>
                      <input
                        type="text" inputMode="numeric" maxLength={6}
                        value={pinVal}
                        onChange={e=>setPinVal(e.target.value.replace(/\D/g,"").slice(0,6))}
                        placeholder="PIN 6 หลัก"
                        style={{ width:"100%",padding:"9px 12px",fontSize:22,fontWeight:700,letterSpacing:10,border:"1.5px solid #a78bfa",borderRadius:9,outline:"none",background:"white",color:"#7c3aed",fontFamily:"monospace",boxSizing:"border-box",textAlign:"center" }}
                      />
                    </div>
                    <Btn variant="purple" small onClick={()=>{
                      if(pinVal.length!==6) return;
                      setHospitals(p=>p.map(x=>x.id===h.id?{...x,pin:pinVal}:x));
                      setEditPinId(null);
                    }}>
                      <i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก PIN
                    </Btn>
                    <Btn variant="outline" small onClick={()=>setEditPinId(null)}>ยกเลิก</Btn>
                  </div>
                )}
              </div>
            );})}
          </div>
        </div>
      )}

      {/* ── CPAP-only hospitals ── */}
      {cpapHosps.length>0 && (
        <div>
          <div style={{ fontSize:14,fontWeight:700,color:"#7c3aed",marginBottom:8,display:"flex",alignItems:"center",gap:6 }}>
            <i className="ti ti-device-heart-monitor" style={{ fontSize:14 }}></i>CPAP-only — ไม่ทำ Sleep Test ({cpapHosps.length} แห่ง)
          </div>
          <div style={{ ...FL,gap:7 }}>
            {cpapHosps.map(h=>{ const c=hc(h.id,hospitals); return (
              <div key={h.id} style={{ background:"#fafaff",border:"1.5px solid #ddd6fe",borderRadius:12,...R,gap:12,padding:"11px 14px" }}>
                <div style={{ width:34,height:34,borderRadius:9,background:"#ede9fe",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <i className="ti ti-device-heart-monitor" style={{ fontSize:17,color:"#7c3aed" }}></i>
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:14,fontWeight:600,color:T.ink }}>{h.name}</div>
                  <div style={{ fontSize:13,color:"#7c3aed",display:"flex",alignItems:"center",gap:8 }}>
                    {h.city&&`${h.city} · `}{HOSP_TYPE_LABEL[h.type]}
                    {h.contractEnd && (()=>{ const st=contractStatus(h); return st?<span style={{ fontSize:12,fontWeight:700,color:st.color,background:st.bg,padding:"1px 7px",borderRadius:6 }}>{st.label}</span>:null; })()}
                  </div>
                  {h.contractStart && <div style={{ fontSize:12,color:T.faint }}>สัญญา: {fmtD(h.contractStart)} — {fmtD(h.contractEnd)}</div>}
                </div>
                {/* CPAP Only badge */}
                <div style={{ padding:"4px 11px",borderRadius:20,background:"#ede9fe",border:"1px solid #a78bfa" }}>
                  <span style={{ fontSize:13,fontWeight:700,color:"#7c3aed" }}>CPAP Sales เท่านั้น</span>
                </div>
                {/* Toggle back to full */}
                <button onClick={()=>openContract(h)}
                  style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:`1px solid ${h.contractEnd?"#e2e8f0":"#fde68a"}`,borderRadius:8,background:h.contractEnd?"white":"#fef9c3",color:h.contractEnd?"#475569":"#92400e",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                  <i className="ti ti-file-text" style={{fontSize:14}}></i>สัญญา
                </button>
                <button onClick={()=>toggleCpapOnly(h.id)} title="เปลี่ยนเป็น Sleep Test + CPAP"
                  style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:"1px solid #e2e8f0",borderRadius:8,background:"white",color:"#475569",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                  <i className="ti ti-transfer" style={{fontSize:14}}></i>เปลี่ยนเป็น Sleep Test
                </button>
                <button onClick={()=>{ if(window.confirm(`ลบ "${h.name}" ออกจากระบบ?`)) setHospitals(p=>p.filter(x=>x.id!==h.id)); }}
                  style={{ padding:"5px 11px",fontSize:13,fontWeight:600,border:"1px solid #fecaca",borderRadius:8,background:"#fef2f2",color:"#dc2626",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                  <i className="ti ti-trash" style={{fontSize:14}}></i>ลบ
                </button>
              </div>
            );})}
          </div>
        </div>
      )}

      <div style={{ padding:"11px 14px",background:"#fef9c3",borderRadius:11,border:"0.5px solid #fde68a",...R,gap:8 }}>
        <i className="ti ti-info-circle" style={{ fontSize:15,color:"#92400e",flexShrink:0 }}></i>
        <div style={{ fontSize:14,color:"#92400e" }}>
          CPAP-only คือ รพ. ที่มีเฉพาะ CPAP Sales — จะไม่ปรากฎในตารางนัดหมาย Sleep Test
          · Sleep Test+CPAP ตั้งราคา PSG ได้โดยกดไอคอน 💰
        </div>
      </div>
    </div>
  );
}

  const add = () => {
    if(!form.name.trim()) return;
    setHospitals(p=>[...p,{ id:"h"+Date.now(),...form,name:form.name.trim(),short:form.short.trim()||form.name.trim(),city:form.city.trim(),cap:Number(form.cap)||2,psgPrice:Number(form.psgPrice)||5800 }]);
    setForm({ name:"",short:"",city:"",type:"private_ins",cap:2,psgPrice:5800 });
    setAdding(false);
  };
  const savePrice = (id) => {
    setHospitals(p=>p.map(h=>h.id===id?{...h,psgPrice:Number(priceVal)||5800}:h));
    setEditPriceId(null);
  };


// ── Manage Sales ─────────────────────────────────────────────────────────────
function ManageSales({ salesList=[], setSalesList }) {
  const [newName, setNewName] = useState("");
  const [editIdx, setEditIdx] = useState(null);
  const [editVal, setEditVal] = useState("");

  const add = () => {
    const n = newName.trim();
    if(!n || salesList.includes(n)) return;
    setSalesList(p=>[...p, n]);
    setNewName("");
  };
  const remove = (idx) => { if(window.confirm(`ลบ "${salesList[idx]}" ออกจากรายชื่อ Sales?`)) setSalesList(p=>p.filter((_,i)=>i!==idx)); };
  const saveEdit = (idx) => {
    const n = editVal.trim();
    if(!n) return;
    setSalesList(p=>p.map((s,i)=>i===idx?n:s));
    setEditIdx(null); setEditVal("");
  };

  return (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"18px 16px" }}>
      {/* Divider */}
      <div style={{ borderTop:`1px solid ${T.line}`, paddingTop:18, marginBottom:14 }}>
        <div style={{ ...R, justifyContent:"space-between", marginBottom:14 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:700, color:T.navy }}>รายชื่อ Sales ({salesList.length} คน)</div>
            <div style={{ fontSize:13, color:T.faint, marginTop:2 }}>ชื่อเหล่านี้จะแสดงใน Sale Report 3N และ Dropdown เลือก Sales</div>
          </div>
        </div>

        {/* Add new */}
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          <input
            value={newName}
            onChange={e=>setNewName(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&add()}
            placeholder="ชื่อ-นามสกุล Sales คนใหม่"
            style={{ flex:1, padding:"9px 13px", fontSize:14, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", background:T.card, color:T.ink, fontFamily:FONT }}
            onFocus={e=>e.target.style.borderColor="#059669"}
            onBlur={e=>e.target.style.borderColor=T.line}
          />
          <button onClick={add} disabled={!newName.trim()}
            style={{ padding:"9px 18px", fontSize:14, fontWeight:700, borderRadius:10, background:newName.trim()?"#059669":"#e2e8f0", color:newName.trim()?"white":"#94a3b8", border:"none", cursor:newName.trim()?"pointer":"not-allowed", fontFamily:FONT, display:"flex", alignItems:"center", gap:6 }}>
            <i className="ti ti-plus" style={{ fontSize:15 }}></i> เพิ่ม
          </button>
        </div>

        {/* Sales list */}
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          {salesList.map((name,i)=>(
            <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", background:T.card, border:`0.5px solid ${T.line}`, borderRadius:11 }}>
              <div style={{ width:34, height:34, borderRadius:"50%", background:"#d1fae5", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:14, fontWeight:700, color:"#059669" }}>
                {name.trim().split(" ").map(w=>w[0]||"").join("").slice(0,2)}
              </div>
              {editIdx===i ? (
                <>
                  <input value={editVal} onChange={e=>setEditVal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&saveEdit(i)}
                    style={{ flex:1, padding:"6px 10px", fontSize:14, border:`1.5px solid #059669`, borderRadius:8, outline:"none", background:"white", color:T.ink, fontFamily:FONT }} autoFocus />
                  <button onClick={()=>saveEdit(i)} style={{ padding:"5px 12px", fontSize:14, fontWeight:700, borderRadius:8, background:"#059669", color:"white", border:"none", cursor:"pointer" }}>บันทึก</button>
                  <button onClick={()=>setEditIdx(null)} style={{ padding:"5px 10px", fontSize:14, borderRadius:8, border:`0.5px solid ${T.line}`, background:T.card, color:T.muted, cursor:"pointer" }}>ยกเลิก</button>
                </>
              ) : (
                <>
                  <span style={{ flex:1, fontSize:14, fontWeight:600, color:T.ink }}>{name}</span>
                  <button onClick={()=>{ setEditIdx(i); setEditVal(name); }}
                    style={{ padding:"5px 12px",fontSize:13,fontWeight:600,border:`1px solid #e2e8f0`,borderRadius:8,background:"white",color:"#475569",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-edit" style={{fontSize:14}}></i>แก้ชื่อ
                  </button>
                  <button onClick={()=>remove(i)}
                    style={{ padding:"5px 12px",fontSize:13,fontWeight:600,border:"1px solid #fecaca",borderRadius:8,background:"#fef2f2",color:T.red,cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-trash" style={{fontSize:14}}></i>ลบ
                  </button>
                </>
              )}
            </div>
          ))}
          {salesList.length===0 && (
            <div style={{ padding:"20px", textAlign:"center", color:T.faint, fontSize:14, background:T.surf, borderRadius:11, border:`0.5px solid ${T.line}` }}>
              ยังไม่มีรายชื่อ Sales — กรอกชื่อแล้วกด "เพิ่ม" ด้านบนค่ะ
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Manage Techs ─────────────────────────────────────────────────────────────
// ── StaffPinSettings — Admin ตั้ง PIN สำหรับเจ้าหน้าที่ ──────────────────────────
function StaffPinSettings({ staffPins, setStaffPins }) {
  const [form, setForm] = useState({ ...staffPins });
  const [saved, setSaved] = useState(false);
  const [show, setShow] = useState({ admin:false, tech:false, sales:false });

  const staff = [
    { id:"admin",  label:"3N Admin",           icon:"ti-shield-half",  color:"#6d28d9", bg:"#dbeafe" },
    { id:"tech",   label:"3N Sleep Technician", icon:"ti-stethoscope",  color:"#7c3aed", bg:"#ede9fe" },
    { id:"sales",  label:"3N Sales / ฝ่ายขาย",  icon:"ti-chart-bar",    color:"#059669", bg:"#d1fae5" },
  ];

  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [okMsg, setOkMsg] = useState("");
  const save = async () => {
    const e = {}, done = [];
    setBusy(true); setOkMsg("");
    for (const s of staff) {
      const v = (form[s.id]||"").trim(); if (!v) continue;
      if (v.length < 6) { e[s.id] = "PIN ต้องยาวอย่างน้อย 6 ตัว"; continue; }
      try { await sbSetPin({ role:s.id, name:INIT_USERS.find(u=>u.id===s.id)?.name }, v); done.push(s.id); }
      catch(ex) { e[s.id] = "เปลี่ยนไม่สำเร็จ: " + (ex.message||"เชื่อมต่อไม่ได้") + (ex.message==="admin only"?" (กรุณา Logout แล้ว Login ใหม่)":""); }
    }
    setErrs(e); setBusy(false);
    if (done.length) { setForm(f=>{ const n={...f}; done.forEach(k=>n[k]=""); return n; }); setSaved(true); setOkMsg(`เปลี่ยน PIN สำเร็จ: ${done.map(k=>staff.find(s=>s.id===k).label).join(", ")}`); setTimeout(()=>setSaved(false), 2500); }
    else if (!Object.keys(e).length) setOkMsg("ยังไม่ได้กรอก PIN ใหม่");
  };

  return (
    <div style={{ padding:"20px 24px", fontFamily:FONT }}>
      <div style={{ fontSize:17, fontWeight:800, color:T.navy, marginBottom:4, display:"flex", alignItems:"center", gap:8 }}>
        <i className="ti ti-lock" style={{ fontSize:18, color:"#7c3aed" }}></i>
        ตั้งค่า PIN เจ้าหน้าที่ 3N
      </div>
      <div style={{ fontSize:14, color:T.faint, marginBottom:20 }}>
        PIN ใช้สำหรับ Login เข้าระบบ — เปลี่ยนได้ตลอดเวลา
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:14, maxWidth:480 }}>
        {staff.map(s => (
          <div key={s.id} style={{ padding:"16px 18px", background:"white", borderRadius:14, border:`1.5px solid ${T.line}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:s.bg, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <i className={`ti ${s.icon}`} style={{ fontSize:17, color:s.color }}></i>
              </div>
              <div style={{ fontSize:14, fontWeight:700, color:s.color }}>{s.label}</div>
            </div>
            <div style={{ fontSize:13, fontWeight:600, color:T.navy, marginBottom:6 }}>PIN ใหม่ (อย่างน้อย 6 ตัว)</div>
            <div style={{ position:"relative" }}>
              <input
                type={show[s.id] ? "text" : "password"}
                value={form[s.id] || ""}
                onChange={e => setForm(f=>({...f, [s.id]: e.target.value.slice(0,20)}))}
                placeholder="กรอก PIN ใหม่"
                style={{ width:"100%", padding:"10px 42px 10px 14px", fontSize:16, letterSpacing:4, border:`1.5px solid ${T.line}`, borderRadius:10, outline:"none", fontFamily:"monospace", boxSizing:"border-box", color:T.navy }}
              />
              <button onClick={()=>setShow(v=>({...v,[s.id]:!v[s.id]}))}
                style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:T.muted, fontSize:16 }}>
                <i className={`ti ${show[s.id]?"ti-eye-off":"ti-eye"}`}></i>
              </button>
            </div>
            {errs[s.id] && <div style={{ marginTop:6, fontSize:13, color:"#dc2626" }}>{errs[s.id]}</div>}
          </div>
        ))}

        <button onClick={save}
          style={{ padding:"13px", fontSize:15, fontWeight:700, borderRadius:12, border:"none", background: saved ? "#059669" : "#7c3aed", color:"white", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:8, transition:"all .2s" }}>
          <i className={`ti ${saved ? "ti-check" : "ti-device-floppy"}`} style={{ fontSize:17 }}></i>
          {busy ? "กำลังบันทึก…" : saved ? "บันทึกแล้ว ✓" : "บันทึก PIN"}
        </button>
        {okMsg && <div style={{ fontSize:13.5, color:saved?"#059669":T.muted, fontWeight:600 }}>{okMsg}</div>}

        <div style={{ padding:"10px 14px", background:"#fef9c3", borderRadius:10, border:"0.5px solid #fde047", fontSize:13, color:"#854d0e" }}>
          <i className="ti ti-alert-triangle" style={{ marginRight:6 }}></i>
          หลังบันทึกแล้ว PIN ใหม่จะใช้งานได้ทันที — แจ้งเจ้าหน้าที่เพื่อ login ด้วย PIN ใหม่
        </div>
      </div>
    </div>
  );
}

// ── ประวัติ Sleep Technician (เหมือนข้อมูลแพทย์: รูป + ข้อมูลส่วนตัว) ───────────
function TechModal({ tech, onSave, onClose }) {
  const [f, setF] = useState({ name:"", nick:"", nameEn:"", position:"Sleep Technician", licenseNo:"", phone:"", email:"", lineId:"", startDate:"", note:"", photo:"", active:true, ...tech });
  const [err, setErr] = useState("");
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const inp = { width:"100%", padding:"9px 11px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:9, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const Lbl = ({t,req}) => <div style={{ fontSize:13, fontWeight:600, color:T.muted, marginBottom:4 }}>{t}{req&&<span style={{color:"#dc2626"}}> *</span>}</div>;
  const Sec = ({t}) => <div style={{ gridColumn:"1/-1", fontSize:14, fontWeight:800, color:"#5b21b6", marginTop:6, paddingBottom:4, borderBottom:"1px solid #ede9fe" }}>{t}</div>;
  const fld = (k,lb,o={}) => (<div style={o.full?{gridColumn:"1/-1"}:{}}><Lbl t={lb} req={o.req}/><input type={o.type||"text"} value={f[k]||""} placeholder={o.ph||""} onChange={e=>set(k,e.target.value)} style={inp}/></div>);
  const submit = () => {
    if(!f.name.trim()) { setErr("กรุณากรอกชื่อ-นามสกุล"); return; }
    onSave({ ...f, name:f.name.trim(), nick:(f.nick||"").trim()||f.name.trim().split(" ")[0], id:f.id||("st"+Date.now()) });
  };
  return (
    <ModalShell icon="ti-stethoscope" title={tech.id?"แก้ไขข้อมูล Sleep Technician":"เพิ่ม Sleep Technician"} subtitle="ประวัติและข้อมูลติดต่อ" onClose={onClose} maxWidth={720}
      footer={<><button onClick={onClose} style={modalGhostBtn}>ยกเลิก</button><button onClick={submit} style={modalPrimaryBtn}>บันทึก</button></>}>
      <div style={{ display:"grid", gridTemplateColumns:"170px 1fr", gap:18, padding:"16px 20px" }}>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10 }}>
          <div style={{ width:132, height:132, borderRadius:"50%", border:"3px solid #7c3aed", overflow:"hidden", background:"#f5f3ff", display:"flex", alignItems:"center", justifyContent:"center" }}>
            {f.photo ? <img src={f.photo} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }}/> : <i className="ti ti-user" style={{ fontSize:56, color:"#c4b5fd" }}></i>}
          </div>
          <label style={{ fontSize:13, color:"#6d28d9", fontWeight:700, cursor:"pointer", padding:"6px 12px", borderRadius:8, background:"#f5f3ff" }}>
            {f.photo?"เปลี่ยนรูป":"อัปโหลดรูป"}
            <input type="file" accept="image/*" style={{ display:"none" }} onChange={e=>{ const fl=e.target.files?.[0]; if(fl) compressPhoto(fl,d=>set("photo",d)); e.target.value=""; }}/>
          </label>
          {f.photo && <button onClick={()=>set("photo","")} style={{ border:"none", background:"none", color:"#94a3b8", fontSize:12, cursor:"pointer" }}>ลบรูป</button>}

        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, alignContent:"start" }}>
          <Sec t="ข้อมูลส่วนตัว"/>
          {fld("name","ชื่อ-นามสกุล (ไทย)",{full:true,req:true})}
          {fld("nameEn","ชื่อ-นามสกุล (อังกฤษ)",{full:true})}
          {fld("nick","ชื่อเล่น")}
          {fld("position","ตำแหน่ง")}
          {fld("licenseNo","เลขที่ใบรับรอง / ประกาศนียบัตร")}
          {fld("startDate","วันที่เริ่มงาน",{type:"date"})}
          <Sec t="ข้อมูลติดต่อ"/>
          {fld("phone","เบอร์โทร",{type:"tel"})}
          {fld("email","อีเมล",{type:"email"})}
          {fld("lineId","Line ID",{full:true})}
          {fld("note","หมายเหตุ",{full:true})}
          {err && <div style={{ gridColumn:"1/-1", fontSize:14, color:"#dc2626", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"7px 10px" }}>{err}</div>}
        </div>
      </div>
    </ModalShell>
  );
}
function ManageTechs({ techs, setTechs, techRates, setTechRates, salesList=[], setSalesList }) {
  const [techEdit, setTechEdit] = useState(null);
  const saveTech = (t) => {
    const isNew = !techs.some(x=>x.id===t.id);
    setTechs(p => isNew ? [...p,t] : p.map(x=>x.id===t.id?t:x));
    if(isNew) setTechRates(p=>({...p,[t.id]:{ ...DEFAULT_RATE }}));
    setTechEdit(null);
  };
  const [adding, setAdding] = useState(false);
  const [form, setForm]     = useState({ name:"", nick:"" });
  const [editRateId, setEditRateId] = useState(null);
  const [rateForm, setRateForm]     = useState({ rate1:675, rate2:607.5, scoreRate:350 });

  const add = () => {
    if(!form.name.trim()) return;
    const id = "st"+Date.now();
    setTechs(p=>[...p,{ id, name:form.name.trim(), nick:form.nick.trim()||form.name.split(" ")[0] }]);
    setTechRates(p=>({...p,[id]:{ ...DEFAULT_RATE }}));
    setForm({ name:"",nick:"" }); setAdding(false);
  };
  const saveRate = (id) => {
    setTechRates(p=>({...p,[id]:{ rate1:Number(rateForm.rate1)||675, rate2:Number(rateForm.rate2)||607.5, scoreRate:Number(rateForm.scoreRate)||350 }}));
    setEditRateId(null);
  };
  const openRate = (t) => {
    const r=(techRates||{})[t.id]||DEFAULT_RATE;
    setRateForm({ rate1:r.rate1, rate2:r.rate2, scoreRate:r.scoreRate });
    setEditRateId(t.id);
  };

  return (
    <div style={{ padding:20,...FL,gap:14,flex:1,minHeight:0,overflowY:"auto" }}>
      <div style={{ ...R,justifyContent:"space-between" }}>
        <div style={{ fontSize:16,fontWeight:700,color:T.navy }}>Sleep Technician ({techs.length} คน)</div>
        <Btn variant="purple" small onClick={()=>setTechEdit({})}><i className="ti ti-plus" style={{ fontSize:14 }}></i> เพิ่ม Tech</Btn>
      </div>

      {techEdit && <TechModal tech={techEdit} onSave={saveTech} onClose={()=>setTechEdit(null)} />}
      {false&&(
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:16,...FL,gap:9 }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.ink }}>เพิ่ม Sleep Technician</div>
          <input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="ชื่อ-นามสกุล" style={{ padding:"8px 12px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink }} />
          <input value={form.nick} onChange={e=>setForm(f=>({...f,nick:e.target.value}))} placeholder="ชื่อเล่น (ไม่บังคับ)" style={{ padding:"8px 12px",fontSize:14,border:`0.5px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink }} />
          <div style={{ ...R,gap:8 }}><Btn variant="purple" small onClick={add}><i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก</Btn><Btn variant="outline" small onClick={()=>setAdding(false)}>ยกเลิก</Btn></div>
        </div>
      )}

      {/* Rate table header */}
      <div style={{ padding:"8px 14px",background:"#f5f3ff",borderRadius:10,border:"0.5px solid #ddd6fe",...R,gap:0 }}>
        <div style={{ flex:1,fontSize:13,fontWeight:700,color:"#5b21b6" }}>ชื่อ Tech</div>
        <div style={{ width:80,fontSize:12,color:"#7c3aed",textAlign:"center" }}>ติด 1 case</div>
        <div style={{ width:90,fontSize:12,color:"#7c3aed",textAlign:"center" }}>ติด 2+ case</div>
        <div style={{ width:80,fontSize:12,color:"#7c3aed",textAlign:"center" }}>Score/อ่านผล</div>
        <div style={{ width:36 }}></div>
      </div>

      <div style={{ ...FL,gap:8 }}>
        {techs.map((t,i)=>{
          const c = TPOOL[i%TPOOL.length];
          const r = (techRates||{})[t.id] || DEFAULT_RATE;
          const isEdit = editRateId===t.id;
          return (
            <div key={t.id} style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:12,overflow:"hidden" }}>
              {/* Main row */}
              <div style={{ ...R,gap:12,padding:"12px 14px" }}>
                <div style={{ width:52,height:52,borderRadius:"50%",background:c.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:700,color:c.text,flexShrink:0,border:`2px solid ${c.dot}`,overflow:"hidden" }}>{t.photo ? <img src={t.photo} alt="" style={{ width:"100%",height:"100%",objectFit:"cover" }}/> : tinit(t.name)}</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:14,fontWeight:700,color:T.ink }}>{t.name}</div>
                  <div style={{ fontSize:13,color:T.faint,marginTop:1 }}>ชื่อเล่น: {t.nick}{t.position?` · ${t.position}`:""}</div>
                  {(t.phone||t.email||t.lineId) && <div style={{ fontSize:12.5,color:T.muted,marginTop:2 }}>{[t.phone&&`โทร ${t.phone}`,t.lineId&&`Line ${t.lineId}`,t.email].filter(Boolean).join(" · ")}</div>}
                </div>
                {/* Rate pills */}
                <div style={{ ...R,gap:6 }}>
                  {[["1 case",r.rate1],["2+",r.rate2],["Score",r.scoreRate]].map(([lb,val])=>(
                    <div key={lb} style={{ textAlign:"center",padding:"5px 9px",background:"#f5f3ff",borderRadius:9,border:"0.5px solid #ddd6fe" }}>
                      <div style={{ fontSize:12,color:"#7c3aed",fontWeight:500 }}>{lb}</div>
                      <div style={{ fontSize:14,fontWeight:700,color:"#5b21b6" }}>{Number(val).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
                <div style={{ ...R,gap:6 }}>
                  <button onClick={()=>setTechEdit(t)}
                    style={{ padding:"5px 12px",fontSize:13,fontWeight:600,border:"1px solid #ddd6fe",borderRadius:8,background:"#f5f3ff",color:"#6d28d9",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-user-edit" style={{fontSize:14}}></i>ประวัติ
                  </button>
                  <button onClick={()=>isEdit?setEditRateId(null):openRate(t)}
                    style={{ padding:"5px 12px",fontSize:13,fontWeight:600,border:`1px solid ${isEdit?"#a78bfa":"#e2e8f0"}`,borderRadius:8,background:isEdit?"#ede9fe":"white",color:isEdit?"#7c3aed":"#475569",cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-currency-baht" style={{fontSize:14}}></i>{isEdit?"ปิด":"แก้ค่าตรวจ"}
                  </button>
                  <button onClick={()=>{ if(window.confirm(`ลบ "${t.name}" ออกจากรายชื่อ?`)) setTechs(p=>p.filter(x=>x.id!==t.id)); }}
                    style={{ padding:"5px 12px",fontSize:13,fontWeight:600,border:"1px solid #fecaca",borderRadius:8,background:"#fef2f2",color:T.red,cursor:"pointer",display:"flex",alignItems:"center",gap:5 }}>
                    <i className="ti ti-trash" style={{fontSize:14}}></i>ลบ
                  </button>
                </div>
              </div>

              {/* Rate editor */}
              {isEdit && (
                <div style={{ padding:"12px 14px",borderTop:"0.5px solid #ddd6fe",background:"#faf5ff",...FL,gap:10 }}>
                  <div style={{ fontSize:14,fontWeight:700,color:"#5b21b6",marginBottom:2 }}>
                    <i className="ti ti-currency-baht" style={{ marginRight:5 }}></i>
                    ตั้งค่าค่าตอบแทน — {t.name}
                  </div>
                  <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10 }}>
                    {[
                      ["rate1","ค่าติด 1 case/วัน (บาท)","675"],
                      ["rate2","ค่าติด 2+ case/วัน/case (บาท)","607.5"],
                      ["scoreRate","ค่า Score/อ่านผล (บาท)","350"],
                    ].map(([k,label,ph])=>(
                      <div key={k}>
                        <div style={{ fontSize:12,color:"#7c3aed",fontWeight:600,marginBottom:4 }}>{label}</div>
                        <input type="number" value={rateForm[k]} onChange={e=>setRateForm(f=>({...f,[k]:e.target.value}))}
                          placeholder={ph} style={{ width:"100%",padding:"8px 11px",fontSize:15,fontWeight:700,border:"1.5px solid #ddd6fe",borderRadius:9,outline:"none",background:"white",color:"#5b21b6",boxSizing:"border-box",textAlign:"center" }} />
                      </div>
                    ))}
                  </div>
                  <div style={{ ...R,gap:8,marginTop:2 }}>
                    <Btn variant="purple" small onClick={()=>saveRate(t.id)}><i className="ti ti-check" style={{ fontSize:14 }}></i> บันทึก</Btn>
                    <Btn variant="outline" small onClick={()=>setEditRateId(null)}>ยกเลิก</Btn>
                    <button onClick={()=>{ setRateForm({ rate1:DEFAULT_RATE.rate1, rate2:DEFAULT_RATE.rate2, scoreRate:DEFAULT_RATE.scoreRate }); }}
                      style={{ fontSize:13,padding:"4px 10px",borderRadius:7,border:"0.5px solid #ddd6fe",background:"white",color:"#7c3aed",cursor:"pointer",marginLeft:"auto" }}>ค่า Default</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Summary note */}
      <div style={{ padding:"12px 14px",background:"#eff6ff",borderRadius:12,border:"0.5px solid #bfdbfe",...R,gap:10 }}>
        <i className="ti ti-info-circle" style={{ fontSize:17,color:T.blue,flexShrink:0 }}></i>
        <div style={{ fontSize:14,color:"#1e40af" }}>
          ค่าตอบแทนจะคำนวณตาม case ต่อวันต่อ รพ. — Export Excel จะแสดงค่าตอบแทนรายผู้ป่วยอัตโนมัติ
        </div>
      </div>

      {/* ── จัดการ Sales ── */}
      <ManageSales salesList={salesList} setSalesList={setSalesList} />
    </div>
  );
}

// ── Data Manager (Export / Import / Auto-save) ────────────────────────────────
// ════════════════════════════════════════════════════════════════════
//  Cloud (Supabase) — ล็อกอินจริง + ฐานข้อมูลกลาง (เรียก REST ตรง ไม่ต้องติดตั้งแพ็กเกจเพิ่ม)
//  URL และ Publishable key เป็นค่าสาธารณะ ใส่ในเว็บได้ (ความปลอดภัยอยู่ที่ RLS ฝั่งฐานข้อมูล)
// ════════════════════════════════════════════════════════════════════
const SB_URL = "https://grqvrjvqfnzyhpfrydos.supabase.co";
const SB_KEY = "sb_publishable_hX2HsmZrXSR_Z4whFzwEEA_Q7W9Xvrj";
const sbEmail = (u) => `${u.role==="hospital" ? u.hospId : u.role}@3n-sleep.app`;
const _sb = { session:null, synced:{ appts:{}, hospitals:{}, settings:{} }, known:{}, queue:Promise.resolve(), pending:0, onStatus:null };

async function sbRaw(path, { method="GET", body, headers={}, token, retry=true } = {}) {
  const tk = token || _sb.session?.access_token || SB_KEY;
  const res = await fetch(SB_URL + path, {
    method, body: body===undefined ? undefined : JSON.stringify(body),
    headers: { apikey:SB_KEY, Authorization:`Bearer ${tk}`, "Content-Type":"application/json", ...headers },
  });
  if (res.status===401 && retry && _sb.session?.refresh_token && !token) {
    if (await sbRefresh()) return sbRaw(path, { method, body, headers, retry:false });
  }
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch(e) {}
  if (!res.ok) { const err = new Error(json?.message || json?.msg || json?.error_description || `HTTP ${res.status}`); err.status = res.status; throw err; }
  return json;
}
async function sbRefresh() {
  try {
    const j = await sbRaw("/auth/v1/token?grant_type=refresh_token", { method:"POST", body:{ refresh_token:_sb.session.refresh_token }, token:SB_KEY, retry:false });
    _sb.session = { access_token:j.access_token, refresh_token:j.refresh_token, user:j.user }; return true;
  } catch(e) { _sb.session = null; return false; }
}
async function sbLogin(email, password) {
  const j = await sbRaw("/auth/v1/token?grant_type=password", { method:"POST", body:{ email, password }, token:SB_KEY, retry:false });
  _sb.session = { access_token:j.access_token, refresh_token:j.refresh_token, user:j.user };
  const prof = await sbRaw(`/rest/v1/profiles?select=role,hosp_id,display_name&id=eq.${j.user.id}`);
  if (!prof?.[0]) throw new Error("บัญชีนี้ยังไม่มีสิทธิ์ในระบบ");
  return prof[0];
}
function sbLogout() { _sb.session = null; _sb.synced = { appts:{}, hospitals:{}, settings:{} }; _sb.known = {}; }

// ── แยกนัดหมาย → (ข้อมูลหลัก, Sleep Report, ข้อมูลราคา) เพื่อให้ รพ. ไม่เห็นข้อมูลลับ ──
function splitAppt(a) {
  const { sleepReport, cpapPurchase, ...rest } = a;
  let priv = null, cp = cpapPurchase;
  if (cpapPurchase && (cpapPurchase.price!==undefined || cpapPurchase.commissionRate!==undefined)) {
    const { price, commissionRate, ...cpRest } = cpapPurchase;
    priv = {}; if (price!==undefined) priv.price = price; if (commissionRate!==undefined) priv.commissionRate = commissionRate;
    cp = cpRest;
  }
  const main = cp!==undefined ? { ...rest, cpapPurchase:cp } : rest;
  return { main, report: sleepReport||null, priv };
}
function mergeAppt(main, report, priv) {
  const a = { ...main };
  if (report) a.sleepReport = report;
  if (priv) a.cpapPurchase = { ...(a.cpapPurchase||{}), ...priv };
  return a;
}
const jstr = (x) => JSON.stringify(x ?? null);
const SETTING_KEYS = ["techs","assignments","checkins","dayBlocks","companyHolidays","techRates","salesList","doctors","priceList","cpapProducts"];
const stripPin = (h) => { const { pin, ...rest } = h; return rest; };

// ── โหลดข้อมูลทั้งหมดตามสิทธิ์ของผู้ใช้ ──
async function sbLoadAll(role) {
  const staff = role!=="hospital";
  const [ap, rep, priv, hosp, sett] = await Promise.all([
    sbRaw("/rest/v1/appointments?select=id,data,updated_at&order=id"),
    sbRaw("/rest/v1/sleep_reports?select=appt_id,data"),
    (role==="admin"||role==="sales") ? sbRaw("/rest/v1/appointment_private?select=appt_id,data") : Promise.resolve([]),
    sbRaw("/rest/v1/hospitals?select=id,data,updated_at&order=id"),
    staff ? sbRaw("/rest/v1/settings?select=key,data,updated_at") : Promise.resolve([]),
  ]);
  const repM = Object.fromEntries((rep||[]).map(r=>[r.appt_id, r.data]));
  const prvM = Object.fromEntries((priv||[]).map(r=>[r.appt_id, r.data]));
  const appts = (ap||[]).map(r=>mergeAppt(r.data, repM[r.id], prvM[r.id]));
  const hospitals = (hosp||[]).map(r=>({ pin:"", ...r.data }));
  const settings = {}; (sett||[]).forEach(r=>{ settings[r.key] = r.data; });
  // เก็บสถานะที่ซิงก์แล้ว
  _sb.synced = { appts:{}, hospitals:{}, settings:{} }; _sb.known = { appts:{}, hospitals:{}, settings:{} };
  (ap||[]).forEach(r=>{ const sp = splitAppt(appts.find(x=>x.id===r.id)); _sb.synced.appts[r.id] = { main:jstr(sp.main), report:jstr(sp.report), priv:jstr(sp.priv) }; _sb.known.appts[r.id] = r.updated_at; });
  (hosp||[]).forEach(r=>{ _sb.synced.hospitals[r.id] = jstr(r.data); _sb.known.hospitals[r.id] = r.updated_at; });
  (sett||[]).forEach(r=>{ _sb.synced.settings[r.key] = jstr(r.data); _sb.known.settings[r.key] = r.updated_at; });
  return { appts, hospitals, settings };
}

// ── เขียนเฉพาะรายการที่เปลี่ยน (คิวต่อเนื่อง ไม่ทับกัน) ──
function sbEnqueue(fn) {
  _sb.pending++; _sb.onStatus?.("saving");
  _sb.queue = _sb.queue.then(fn).then(
    () => { _sb.pending--; if(_sb.pending===0) _sb.onStatus?.("saved"); },
    (e) => { _sb.pending--; console.warn("sync failed", e); _sb.onStatus?.("error", e.message); }
  );
}
const upsertHdr = { Prefer:"resolution=merge-duplicates,return=representation" };
async function sbSyncAppts(next, role) {
  const cur = _sb.synced.appts, nextIds = new Set(next.map(a=>a.id));
  const mainRows = [], repRows = [], privRows = [], touched = {};
  next.forEach(a => {
    const sp = splitAppt(a), m = jstr(sp.main), r = jstr(sp.report), p = jstr(sp.priv), old = cur[a.id];
    const ch = { main: !old || old.main!==m, report: sp.report && (!old || old.report!==r), priv: sp.priv && (!old || old.priv!==p) };
    if (!ch.main && !ch.report && !ch.priv) return;
    mainRows.push({ id:a.id, hosp_id:a.hospId, data:sp.main });         // แตะแถวหลักเสมอ เพื่อให้เครื่องอื่นเห็นว่ามีการเปลี่ยน
    if (ch.report) repRows.push({ appt_id:a.id, data:sp.report });
    if (ch.priv)   privRows.push({ appt_id:a.id, data:sp.priv });
    touched[a.id] = { main:m, report:r, priv:p };
  });
  const removed = Object.keys(cur).filter(id=>!nextIds.has(id));
  if (mainRows.length) {
    for (let i=0;i<mainRows.length;i+=50) {
      const out = await sbRaw("/rest/v1/appointments?on_conflict=id", { method:"POST", body:mainRows.slice(i,i+50), headers:upsertHdr });
      (out||[]).forEach(r=>{ _sb.known.appts[r.id] = r.updated_at; });
    }
    if (repRows.length)  await sbRaw("/rest/v1/sleep_reports?on_conflict=appt_id", { method:"POST", body:repRows, headers:upsertHdr });
    if (privRows.length) await sbRaw("/rest/v1/appointment_private?on_conflict=appt_id", { method:"POST", body:privRows, headers:upsertHdr });
    Object.entries(touched).forEach(([id,v])=>{ cur[id] = { main:v.main, report:v.report ?? cur[id]?.report, priv:v.priv ?? cur[id]?.priv }; });
  }
  if (removed.length && role!=="hospital") {
    await sbRaw(`/rest/v1/appointments?id=in.(${removed.map(encodeURIComponent).join(",")})`, { method:"DELETE" });
    removed.forEach(id=>{ delete cur[id]; delete _sb.known.appts[id]; });
  }
}
async function sbSyncHospitals(next, role) {
  if (role!=="admin") return;
  const cur = _sb.synced.hospitals, ids = new Set(next.map(h=>h.id));
  for (const h of next) {
    const d = stripPin(h), j = jstr(d);
    if (cur[h.id]===j) continue;
    const out = await sbRaw("/rest/v1/hospitals?on_conflict=id", { method:"POST", body:[{ id:h.id, data:d }], headers:upsertHdr });
    cur[h.id] = j; if (out?.[0]) _sb.known.hospitals[h.id] = out[0].updated_at;
  }
  const removed = Object.keys(cur).filter(id=>!ids.has(id));
  if (removed.length) { await sbRaw(`/rest/v1/hospitals?id=in.(${removed.map(encodeURIComponent).join(",")})`, { method:"DELETE" }); removed.forEach(id=>delete cur[id]); }
}
async function sbSyncSetting(key, value, role) {
  if (role!=="admin" && role!=="tech") return;
  const j = jstr(value); if (_sb.synced.settings[key]===j) return;
  const out = await sbRaw("/rest/v1/settings?on_conflict=key", { method:"POST", body:[{ key, data:value }], headers:upsertHdr });
  _sb.synced.settings[key] = j; if (out?.[0]) _sb.known.settings[key] = out[0].updated_at;
}
// เปลี่ยน PIN / สร้างบัญชี (เฉพาะ admin) — PIN ไม่ถูกเก็บในตารางข้อมูล
async function sbSetPin(u, pin) {
  return sbRaw("/rest/v1/rpc/admin_upsert_user", { method:"POST", body:{ p_email:sbEmail(u), p_pw:pin, p_role:u.role, p_hosp:u.role==="hospital"?u.hospId:null, p_name:u.name||"" } });
}
// ดึงเฉพาะที่เปลี่ยนจากเครื่องอื่น (เรียกเป็นรอบๆ)
async function sbPoll(role) {
  const out = { appts:null, hospitals:null, settings:{} };
  const ap = await sbRaw("/rest/v1/appointments?select=id,updated_at");
  const k = _sb.known.appts; const apIds = new Set((ap||[]).map(r=>r.id));
  const changed = (ap||[]).filter(r=>k[r.id]!==r.updated_at).map(r=>r.id);
  const gone = Object.keys(k).filter(id=>!apIds.has(id));
  if (changed.length || gone.length) {
    const inList = changed.map(encodeURIComponent).join(",");
    const [rows, rep, prv] = changed.length ? await Promise.all([
      sbRaw(`/rest/v1/appointments?select=id,data,updated_at&id=in.(${inList})`),
      sbRaw(`/rest/v1/sleep_reports?select=appt_id,data&appt_id=in.(${inList})`),
      (role==="admin"||role==="sales") ? sbRaw(`/rest/v1/appointment_private?select=appt_id,data&appt_id=in.(${inList})`) : Promise.resolve([]),
    ]) : [[],[],[]];
    const repM = Object.fromEntries((rep||[]).map(r=>[r.appt_id,r.data])), prvM = Object.fromEntries((prv||[]).map(r=>[r.appt_id,r.data]));
    out.appts = { upsert: (rows||[]).map(r=>{ const a = mergeAppt(r.data, repM[r.id], prvM[r.id]); const sp = splitAppt(a);
      _sb.synced.appts[r.id] = { main:jstr(sp.main), report:jstr(sp.report), priv:jstr(sp.priv) }; k[r.id] = r.updated_at; return a; }), remove: gone };
    gone.forEach(id=>{ delete k[id]; delete _sb.synced.appts[id]; });
  }
  if (role!=="hospital") {
    const st = await sbRaw("/rest/v1/settings?select=key,updated_at");
    for (const r of (st||[])) if (_sb.known.settings[r.key]!==r.updated_at) {
      const row = await sbRaw(`/rest/v1/settings?select=key,data,updated_at&key=eq.${encodeURIComponent(r.key)}`);
      if (row?.[0]) { out.settings[r.key] = row[0].data; _sb.synced.settings[r.key] = jstr(row[0].data); _sb.known.settings[r.key] = row[0].updated_at; }
    }
  }
  return out;
}

const STORAGE_KEY = "3n_sleep_care_data_v1";

function loadSavedData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

function DataManager({ appts, hospitals, techs, assignments, checkins, dayBlocks, techRates, salesList, companyHolidays, doctors, priceList, cpapProducts, onImport }) {
  const [open, setOpen]       = useState(false);
  const [importErr, setImportErr] = useState("");
  const [imported, setImported]   = useState(false);

  // ── Export ──
  const doExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      appts, hospitals, techs, assignments, checkins, dayBlocks,
      techRates, salesList, companyHolidays, doctors, priceList, cpapProducts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `3n-data-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Import ──
  const doImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.appts || !data.hospitals) throw new Error("ไฟล์ไม่ถูกต้อง");
        onImport(data);
        setImported(true);
        setImportErr("");
        setTimeout(() => { setImported(false); setOpen(false); }, 1800);
      } catch (err) {
        setImportErr("ไฟล์ไม่ถูกต้อง กรุณาใช้ไฟล์ที่ export จากระบบนี้เท่านั้น");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div style={{ position:"relative" }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ display:"flex", alignItems:"center", gap:7, padding:"8px 14px", borderRadius:10, border:`1px solid ${T.line}`, background:open?T.blueL:T.card, color:open?T.blue:T.muted, cursor:"pointer", fontSize:14, fontWeight:600, fontFamily:FONT, transition:"all .15s" }}>
        <i className="ti ti-database" style={{ fontSize:17 }}></i>
        ข้อมูล
        <i className={`ti ti-chevron-${open?"up":"down"}`} style={{ fontSize:14 }}></i>
      </button>

      {open && (
        <div style={{ position:"absolute", right:0, top:44, zIndex:100, width:300, background:T.card, border:`1px solid ${T.line}`, borderRadius:16, boxShadow:"0 12px 40px rgba(12,20,69,.15)", padding:20, display:"flex", flexDirection:"column", gap:14 }}>

          {/* Header */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ fontSize:16, fontWeight:800, color:T.navy }}>จัดการข้อมูล</div>
            <button onClick={() => setOpen(false)} style={{ width:26, height:26, border:"none", background:T.surf, borderRadius:7, color:T.muted, cursor:"pointer", fontSize:17, display:"flex", alignItems:"center", justifyContent:"center" }}>×</button>
          </div>

          {/* Summary */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
            {[
              ["ti-calendar","นัดหมาย", appts.length, T.blue, T.blueL],
              ["ti-building-hospital","รพ.", hospitals.length, T.green, T.greenL],
              ["ti-stethoscope","Tech", techs.length, T.purple, T.purpleL],
            ].map(([ic, lb, val, col, bg]) => (
              <div key={lb} style={{ padding:"10px 10px", background:bg, borderRadius:11, textAlign:"center" }}>
                <i className={`ti ${ic}`} style={{ fontSize:17, color:col }}></i>
                <div style={{ fontSize:20, fontWeight:800, color:col, marginTop:3, lineHeight:1 }}>{val}</div>
                <div style={{ fontSize:12, color:col, opacity:.75, marginTop:2 }}>{lb}</div>
              </div>
            ))}
          </div>

          {/* Export Excel */}
          <div style={{ background:"#f0fdf4", borderRadius:12, padding:"14px 16px", display:"flex", flexDirection:"column", gap:8 }}>
            <div style={{ fontSize:14, fontWeight:700, color:T.green, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-table-export" style={{ fontSize:15 }}></i> Export Excel
            </div>
            <div style={{ fontSize:14, color:T.muted, lineHeight:1.6 }}>
              ดึงนัดหมายทั้งหมดออกเป็น <strong>.csv</strong><br/>
              เปิดได้ใน Excel / Google Sheets ทันที
            </div>
            <button
              onClick={()=>{ exportToExcel(appts, hospitals, techs, assignments, checkins, techRates); }}
              style={{ padding:"10px 16px", fontSize:14, fontWeight:700, borderRadius:10, background:T.green, color:"white", border:"none", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
              <i className="ti ti-file-spreadsheet" style={{ fontSize:16 }}></i> Download .csv (Excel)
            </button>
          </div>

          {/* Export JSON */}
          <div style={{ background:T.blueL, borderRadius:12, padding:"14px 16px", display:"flex", flexDirection:"column", gap:8 }}>
            <div style={{ fontSize:14, fontWeight:700, color:T.blue, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-download" style={{ fontSize:15 }}></i> Backup ข้อมูล (JSON)</div>
            <div style={{ fontSize:14, color:T.muted, lineHeight:1.6 }}>
              บันทึกข้อมูลทั้งหมดเป็นไฟล์ <strong>.json</strong><br/>
              นัดหมาย · รพ. · Sleep Tech · เวร · การตั้งค่าทั้งหมด
            </div>
            <button
              onClick={doExport}
              style={{ padding:"10px 16px", fontSize:14, fontWeight:700, borderRadius:10, background:T.blue, color:"white", border:"none", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
              <i className="ti ti-download" style={{ fontSize:16 }}></i> Download .json (Backup)
            </button>
          </div>

          {/* Import */}
          <div style={{ background:T.greenL, borderRadius:12, padding:"14px 16px", display:"flex", flexDirection:"column", gap:8 }}>
            <div style={{ fontSize:14, fontWeight:700, color:T.green, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-upload" style={{ fontSize:15 }}></i> Import ข้อมูล
            </div>
            <div style={{ fontSize:14, color:T.muted, lineHeight:1.6 }}>
              โหลดไฟล์ .json ที่ export ไว้<br/>
              ข้อมูลปัจจุบันจะถูก<strong>แทนที่ทั้งหมด</strong>
            </div>
            {imported && (
              <div style={{ padding:"8px 12px", background:"#d1fae5", borderRadius:9, fontSize:14, color:"#065f46", display:"flex", alignItems:"center", gap:7, fontWeight:600 }}>
                <i className="ti ti-check-circle" style={{ fontSize:15 }}></i> Import สำเร็จ!
              </div>
            )}
            {importErr && (
              <div style={{ padding:"8px 12px", background:T.redL, borderRadius:9, fontSize:14, color:T.red, display:"flex", alignItems:"center", gap:7 }}>
                <i className="ti ti-alert-circle" style={{ fontSize:15 }}></i> {importErr}
              </div>
            )}
            <label style={{ padding:"10px 16px", fontSize:14, fontWeight:700, borderRadius:10, background:T.green, color:"white", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", justifyContent:"center", gap:7, textAlign:"center" }}>
              <i className="ti ti-upload" style={{ fontSize:16 }}></i> เลือกไฟล์ .json
              <input type="file" accept=".json" onChange={doImport} style={{ display:"none" }} />
            </label>
          </div>

          {/* Auto-save note */}
          <div style={{ display:"flex", alignItems:"flex-start", gap:8, padding:"10px 12px", background:T.surf, borderRadius:10, border:`0.5px solid ${T.line}` }}>
            <i className="ti ti-info-circle" style={{ fontSize:17, color:T.muted, flexShrink:0, marginTop:1 }}></i>
            <div style={{ fontSize:13, color:T.muted, lineHeight:1.7 }}>
              ระบบ<strong>บันทึกอัตโนมัติ</strong>ลงในเบราว์เซอร์นี้ทุกครั้งที่มีการเปลี่ยนแปลง ข้อมูลจะยังอยู่หลัง refresh แต่จะหายถ้าล้าง cache — แนะนำให้ Export ไว้เป็นประจำค่ะ
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tech Schedule View ────────────────────────────────────────────────────────
// ── Tech Calendar View — Google Calendar style ────────────────────────────────
function TechCalendarView({ user, techs, appointments, hospitals, assignments }) {
  const today = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const TMF = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const prev = ()=>month===0?(setMonth(11),setYear(y=>y-1)):setMonth(m=>m-1);
  const next = ()=>month===11?(setMonth(0),setYear(y=>y+1)):setMonth(m=>m+1);

  const daysInMonth = new Date(year, month+1, 0).getDate();
  const firstDow    = new Date(year, month, 1).getDay();

  // Build cells
  const cells = [];
  for(let i=0; i<firstDow; i++) cells.push(null);
  for(let d=1; d<=daysInMonth; d++) cells.push(d);
  while(cells.length%7!==0) cells.push(null);

  return (
    <div style={{ display:"flex",flexDirection:"column",height:"100%",fontFamily:FONT }}>
      {/* Header */}
      <div style={{ padding:"12px 18px",background:T.card,borderBottom:`1px solid ${T.line}`,display:"flex",alignItems:"center",gap:12,flexShrink:0 }}>
        <i className="ti ti-calendar-month" style={{ fontSize:18,color:T.blue }}></i>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:16,fontWeight:800,color:T.navy }}>ปฏิทิน Sleep Technician</div>
          <div style={{ fontSize:13,color:T.faint }}>แสดงการ assign tech ต่อ รพ. รายวัน</div>
        </div>
        <div style={{ display:"flex",alignItems:"center",gap:8 }}>
          <button onClick={prev} style={{ width:30,height:30,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.surf,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,color:T.muted }}>‹</button>
          <span style={{ fontSize:16,fontWeight:700,color:T.navy,minWidth:140,textAlign:"center" }}>{TMF[month]} {year+543}</span>
          <button onClick={next} style={{ width:30,height:30,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.surf,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,color:T.muted }}>›</button>
        </div>
      </div>

      {/* Legend — hospital colors */}
      <div style={{ padding:"8px 14px",background:"#f8fafc",borderBottom:`0.5px solid ${T.line}`,display:"flex",gap:6,flexWrap:"wrap" }}>
        {hospitals.filter(h=>!h.cpapOnly).map((h,hi)=>{ const c=CPOOL[hi%CPOOL.length]; return (
          <div key={h.id} style={{ display:"flex",alignItems:"center",gap:4,padding:"3px 9px",borderRadius:20,background:c.bg,border:`0.5px solid ${c.dot}40` }}>
            <div style={{ width:7,height:7,borderRadius:"50%",background:c.dot }}/>
            <span style={{ fontSize:12,fontWeight:700,color:c.text }}>{h.name}</span>
          </div>
        ); })}
      </div>

      {/* Calendar */}
      <div style={{ flex:1,overflowY:"auto",minHeight:0,padding:"10px 12px" }}>
        {/* Day headers */}
        <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3,marginBottom:4 }}>
          {["อา","จ","อ","พ","พฤ","ศ","ส"].map((d,i)=>(
            <div key={d} style={{ textAlign:"center",fontSize:13,fontWeight:700,
              color:i===0?"#dc2626":i===6?"#7c3aed":T.muted,padding:"4px 0" }}>{d}</div>
          ))}
        </div>
        {/* Grid */}
        <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3 }}>
          {cells.map((d,ci)=>{
            if(!d) return <div key={`e${ci}`} style={{ minHeight:80,borderRadius:8,background:"#f8fafc" }}/>;
            const dateKey = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            const isToday = dateKey===todayStr;
            const isSun   = ci%7===0;
            const isSat   = ci%7===6;
            const dayTechs= assignIds(assignments[dateKey]||[]).map(id=>techs.find(t=>t.id===id)).filter(Boolean);
            const dayAppts= appointments.filter(a=>a.date===dateKey&&a.status!=="cancelled");

            // สร้าง chips: แต่ละ tech → chip 1 อัน + รพ. หลักของวันนั้น
            // หา รพ. ที่มีนัดมากที่สุดของวัน (เป็น รพ. หลัก)
            const hospCount = {};
            dayAppts.forEach(a=>{ hospCount[a.hospId]=(hospCount[a.hospId]||0)+1; });
            const mainHospId = Object.keys(hospCount).sort((a,b)=>hospCount[b]-hospCount[a])[0]||null;
            const mainHosp   = mainHospId ? hospitals.find(h=>h.id===mainHospId) : null;
            const mainHi     = mainHospId ? hospitals.findIndex(h=>h.id===mainHospId) : 0;
            const chips = [];
            dayTechs.forEach((t,ti)=>{
              const hosp = mainHosp;
              const c    = hosp ? CPOOL[mainHi%CPOOL.length] : TPOOL[ti%TPOOL.length];
              const nick = t.nick||t.name.split(" ")[0];
              chips.push({ key:t.id, label: hosp ? `${nick} ${hosp.short}` : nick, bg:c.bg, col:c.text, dot:c.dot });
            });

            const showChips = chips.slice(0,4);
            const extra     = chips.length - showChips.length;

            return (
              <div key={dateKey} style={{ minHeight:80,borderRadius:9,padding:"5px 4px 6px",
                background:isToday?"#dbeafe":"white",
                border:isToday?`1.5px solid #3b82f6`:`0.5px solid ${dayTechs.length>0?"#cbd5e1":"#f1f5f9"}`,
                display:"flex",flexDirection:"column",gap:2 }}>
                {/* Date */}
                <div style={{ textAlign:"center",fontSize:14,fontWeight:isToday?800:600,lineHeight:1.3,
                  color:isToday?"#6d28d9":isSun?"#dc2626":isSat?"#7c3aed":T.navy }}>{d}</div>
                {/* Chips */}
                {showChips.map(ch=>(
                  <div key={ch.key} style={{ fontSize:11,fontWeight:700,padding:"2px 5px",borderRadius:5,
                    background:ch.bg,color:ch.col,
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
                    borderLeft:`2px solid ${ch.dot}` }}>
                    {ch.label}
                  </div>
                ))}
                {extra>0 && <div style={{ fontSize:11,color:T.faint,textAlign:"center" }}>+{extra} อื่นๆ</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TechScheduleView({ user, techs, appointments, hospitals, assignments, checkins, setCheckins }) {
  const today  = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [mode,  setMode]  = useState("team"); // calendar | team | individual
  const myTech = techs.find(t=>t.id===user.id);
  const [selId, setSelId] = useState(myTech?.id||techs[0]?.id||"");

  const pfx  = `${year}-${String(month+1).padStart(2,"0")}`;
  const prev = ()=>month===0?(setMonth(11),setYear(y=>y-1)):setMonth(m=>m-1);
  const next = ()=>month===11?(setMonth(0),setYear(y=>y+1)):setMonth(m=>m+1);

  const isTechRole = user.role==="tech";
  const isAdmin    = user.role==="admin";
  const DOW  = ["อา","จ","อ","พ","พฤ","ศ","ส"];
  const DOWF = ["อา","จันทร์","อังคาร","พุธ","พฤหัส","ศุกร์","เสาร์"];
  const TMF = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];

  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;

  // ── Calendar Grid View ────────────────────────────────────────────────────────
  const CalendarView = () => {
    const daysInMonth = new Date(year, month+1, 0).getDate();
    const firstDow    = new Date(year, month, 1).getDay(); // 0=อา
    const cells = [];
    // blank cells before month start
    for(let i=0; i<firstDow; i++) cells.push(null);
    for(let d=1; d<=daysInMonth; d++) cells.push(d);
    // pad to complete last row
    while(cells.length%7!==0) cells.push(null);

    const CHIP_COLORS = [
      ["#fef9c3","#854d0e"],["#d1fae5","#065f46"],["#dbeafe","#1e40af"],
      ["#ede9fe","#5b21b6"],["#fce7f3","#9d174d"],["#ffedd5","#9a3412"],
    ];

    return (
      <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"12px 14px" }}>
        {/* Day headers */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:2, marginBottom:4 }}>
          {["อา","จ","อ","พ","พฤ","ศ","ส"].map((d,i)=>(
            <div key={d} style={{ textAlign:"center", fontSize:13, fontWeight:700,
              color:i===0?"#dc2626":i===6?"#7c3aed":T.muted, padding:"4px 0" }}>{d}</div>
          ))}
        </div>
        {/* Calendar grid */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:3 }}>
          {cells.map((d,ci)=>{
            if(!d) return <div key={`e${ci}`} style={{ minHeight:72, borderRadius:8, background:"#f8fafc" }}/>;
            const dateKey = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            const isToday = dateKey===todayStr;
            const isSun   = ci%7===0;
            const isSat   = ci%7===6;
            const dayAppts= appointments.filter(a=>a.date===dateKey&&a.status!=="cancelled");
            const dayTechs= assignIds(assignments[dateKey]||[]).map(id=>techs.find(t=>t.id===id)).filter(Boolean);

            return (
              <div key={dateKey} style={{ minHeight:76, borderRadius:8, padding:"4px 4px 5px",
                background:isToday?"#dbeafe":"#fff",
                border:isToday?`1.5px solid #3b82f6`:"0.5px solid #e2e8f0",
                display:"flex", flexDirection:"column", gap:2 }}>
                {/* Date number */}
                <div style={{ fontSize:14, fontWeight:isToday?800:600, color:isToday?"#6d28d9":isSun?"#dc2626":isSat?"#7c3aed":T.navy,
                  textAlign:"center", lineHeight:1.3 }}>{d}</div>
                {/* Tech chips */}
                {dayTechs.map((t,ti)=>{
                  const ci2=techs.findIndex(x=>x.id===t.id);
                  const [bg,col]=CHIP_COLORS[ci2%CHIP_COLORS.length];
                  return (
                    <div key={t.id} style={{ fontSize:11, fontWeight:700, padding:"1px 4px",
                      borderRadius:4, background:bg, color:col,
                      overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {t.nick||t.name.split(" ")[0]}
                    </div>
                  );
                })}
                {/* Appt chips */}
                {dayAppts.slice(0,3).map(a=>{
                  const hosp=hospitals.find(h=>h.id===a.hospId);
                  const ci3=hospitals.findIndex(h=>h.id===a.hospId);
                  const colors=[["#f3f4f6","#374151"],["#fef3c7","#92400e"],["#ecfdf5","#064e3b"],["#eff6ff","#1e3a8a"],["#fdf4ff","#581c87"]];
                  const [bg2,col2]=colors[ci3%colors.length];
                  return (
                    <div key={a.id} style={{ fontSize:11, padding:"1px 4px", borderRadius:4, background:bg2, color:col2,
                      overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {hosp?.short||"?"}-{(a.name||"").split(" ")[0].slice(0,4)}
                    </div>
                  );
                })}
                {dayAppts.length>3 && (
                  <div style={{ fontSize:11, color:T.faint, textAlign:"center" }}>+{dayAppts.length-3}</div>
                )}
              </div>
            );
          })}
        </div>
        {/* Legend: Tech colors */}
        <div style={{ marginTop:12, display:"flex", flexWrap:"wrap", gap:6 }}>
          {techs.map((t,ti)=>{
            const [bg,col]=CHIP_COLORS[ti%CHIP_COLORS.length];
            return (
              <div key={t.id} style={{ display:"flex",alignItems:"center",gap:4,padding:"3px 9px",borderRadius:20,background:bg,border:`0.5px solid ${col}30` }}>
                <span style={{ fontSize:12,fontWeight:700,color:col }}>{t.nick||t.name.split(" ")[0]}</span>
                <span style={{ fontSize:11,color:col,opacity:.7 }}>{t.name.split(" ")[0]}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // วันทั้งหมดที่มีเวรในเดือนนี้
  const allDays = [...new Set(
    Object.entries(assignments)
      .filter(([k,v])=>k.startsWith(pfx)&&v.length>0)
      .map(([k])=>k)
  )].sort();

  const totalShifts = Object.entries(assignments)
    .filter(([k,v])=>k.startsWith(pfx))
    .reduce((s,[,v])=>s+v.length,0);

  const toggleCheckin = (dateKey, techId) => {
    setCheckins(prev=>{
      const cur=prev[dateKey]||[];
      const nxt=assignIds(cur).includes(techId)?cur.filter(x=>x!==techId):[...cur,techId];
      return {...prev,[dateKey]:nxt};
    });
  };

  // ─── Team View: ดูทุกคนพร้อมกัน ─────────────────────────────────────────────
  const TeamView = () => (
    <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"14px 18px", display:"flex", flexDirection:"column", gap:10 }}>
      {allDays.length===0 && (
        <div style={{ display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"60%",gap:14,color:T.faint }}>
          <div style={{ width:64,height:64,borderRadius:18,background:T.surf,display:"flex",alignItems:"center",justifyContent:"center",border:`0.5px solid ${T.line}` }}>
            <i className="ti ti-calendar-off" style={{ fontSize:30 }}></i>
          </div>
          <div style={{ fontSize:16,fontWeight:600,color:T.muted }}>ยังไม่มีเวรเดือนนี้</div>
          <div style={{ fontSize:14,color:T.faint }}>Admin assign เวรใน Tab รายเดือน</div>
        </div>
      )}
      {allDays.map(dateKey=>{
        const d       = new Date(dateKey);
        const dow     = DOW[d.getDay()];
        const isSun   = d.getDay()===0;
        const isTod   = dateKey===todayStr;
        const isPast  = d < new Date(today.toDateString());
        const dayTechs= assignIds(assignments[dateKey]||[]).map(id=>techs.find(t=>t.id===id)).filter(Boolean);
        const dayAppts= appointments.filter(a=>a.date===dateKey&&a.status!=="cancelled");
        const allOk   = dayTechs.every(t=>(checkins[dateKey]||[]).includes(t.id));

        // จัดกลุ่มตาม รพ.
        const byHosp = {};
        dayAppts.forEach(a=>{ if(!byHosp[a.hospId]) byHosp[a.hospId]=[]; byHosp[a.hospId].push(a); });

        return (
          <div key={dateKey} style={{ background:T.card, border:isTod?`1.5px solid ${T.blue}`:allOk&&dayTechs.length>0?`1px solid #86efac`:`0.5px solid ${T.line}`, borderRadius:14, overflow:"hidden" }}>
            {/* Date strip + techs */}
            <div style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 16px", background:isTod?T.blueL:allOk&&dayTechs.length>0?"#f0fdf4":T.surf, borderBottom:`0.5px solid ${T.line}` }}>
              {/* Date badge */}
              <div style={{ width:48, textAlign:"center", flexShrink:0 }}>
                <div style={{ fontSize:24, fontWeight:800, color:isTod?T.blue:isSun?"#dc2626":T.navy, lineHeight:1 }}>{d.getDate()}</div>
                <div style={{ fontSize:12, fontWeight:700, color:isTod?T.blue:isSun?"#dc2626":T.muted }}>{dow}</div>
              </div>

              {/* Techs */}
              <div style={{ flex:1, display:"flex", gap:6, flexWrap:"wrap" }}>
                {dayTechs.length===0 && <span style={{ fontSize:13,color:T.faint }}>ไม่มี Tech</span>}
                {dayTechs.map(t=>{
                  const ci=techs.findIndex(x=>x.id===t.id);
                  const c=TPOOL[ci%TPOOL.length];
                  const ok=(checkins[dateKey]||[]).includes(t.id);
                  return (
                    <div key={t.id}
                      onClick={isAdmin?()=>toggleCheckin(dateKey,t.id):undefined}
                      style={{ display:"flex",alignItems:"center",gap:6,padding:"5px 11px 5px 6px",borderRadius:20,background:ok?"#dcfce7":c.bg,border:`1px solid ${ok?"#86efac":c.dot}`,cursor:isAdmin?"pointer":"default",transition:"all .12s" }}>
                      <div style={{ width:26,height:26,borderRadius:"50%",background:c.dot,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:"white",flexShrink:0 }}>
                        {tinit(t.name)}
                      </div>
                      <span style={{ fontSize:14,fontWeight:ok?700:500,color:ok?"#166534":c.text,whiteSpace:"nowrap" }}>{t.name}</span>
                      {ok
                        ? <i className="ti ti-check-circle" style={{ fontSize:14,color:"#16a34a",flexShrink:0 }}></i>
                        : isAdmin && <i className="ti ti-clock" style={{ fontSize:14,color:c.dot,opacity:.5,flexShrink:0 }}></i>
                      }
                    </div>
                  );
                })}
              </div>

              {/* Case count */}
              <div style={{ flexShrink:0, textAlign:"right" }}>
                <div style={{ fontSize:18,fontWeight:800,color:isTod?T.blue:T.ink,lineHeight:1 }}>{dayAppts.length}</div>
                <div style={{ fontSize:11,color:T.faint }}>case</div>
              </div>
            </div>

            {/* Hospital breakdown */}
            <div style={{ padding:"6px 16px 8px 76px", display:"flex", flexWrap:"wrap", gap:7 }}>
              {Object.entries(byHosp).map(([hospId,happts])=>{
                const h=hospitals.find(x=>x.id===hospId);
                const c=hc(hospId,hospitals);
                return (
                  <div key={hospId} style={{ display:"flex",alignItems:"center",gap:6,padding:"4px 10px",borderRadius:9,background:c.bg,border:`0.5px solid ${c.dot}30` }}>
                    <span style={{ width:8,height:8,borderRadius:"50%",background:c.dot,flexShrink:0 }}></span>
                    <span style={{ fontSize:13,fontWeight:600,color:c.text }}>{h?.name||hospId}</span>
                    <span style={{ fontSize:13,fontWeight:800,color:c.text }}>{happts.length} ราย</span>
                  </div>
                );
              })}
              {dayAppts.length===0 && <span style={{ fontSize:13,color:T.faint,padding:"4px 0" }}>ยังไม่มีนัดหมาย</span>}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ─── Person View: โฟกัสทีละคน ────────────────────────────────────────────────
  const selTech = techs.find(t=>t.id===selId);
  const myDays  = Object.entries(assignments).filter(([k,v])=>k.startsWith(pfx)&&v.includes(selId)).map(([k])=>k).sort();
  const confirmedShifts = myDays.filter(d=>(checkins[d]||[]).includes(selId)).length;
  const totalCases = myDays.reduce((s,d)=>s+appointments.filter(a=>a.date===d&&a.status!=="cancelled").length,0);
  const selCi = techs.findIndex(t=>t.id===selId);
  const selC  = TPOOL[selCi%TPOOL.length];

  const PersonView = () => (
    <div style={{ display:"flex", flex:1, overflow:"hidden" }}>
      {/* Left: tech picker */}
      <div style={{ width:190, borderRight:`1px solid ${T.line}`, overflowY:"auto", flexShrink:0, background:T.surf, padding:"10px 8px", display:"flex", flexDirection:"column", gap:5 }}>
        {techs.map((t,i)=>{
          const c=TPOOL[i%TPOOL.length];
          const on=selId===t.id;
          const mA=Object.entries(assignments).filter(([k,v])=>k.startsWith(pfx)&&v.includes(t.id)).length;
          const mC=Object.entries(checkins).filter(([k,v])=>k.startsWith(pfx)&&v.includes(t.id)).length;
          return (
            <div key={t.id} onClick={()=>setSelId(t.id)}
              style={{ padding:"10px",borderRadius:11,cursor:"pointer",border:on?`2px solid ${c.dot}`:`0.5px solid ${T.line}`,background:on?c.bg:"white",transition:"all .1s" }}>
              <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                <div style={{ width:32,height:32,borderRadius:"50%",background:on?c.dot:"#e2e8f0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,color:on?"white":"#64748b",flexShrink:0 }}>{tinit(t.name)}</div>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:14,fontWeight:on?700:500,color:on?c.text:T.ink,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{t.nick||t.name.split(" ")[0]}</div>
                  <div style={{ fontSize:12,color:on?c.text:T.faint }}>
                    {mC}/{mA} เวร {mA>0?`· ${Math.round(mC/mA*100)}%`:""}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Right: schedule detail */}
      <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"14px 16px" }}>
        {/* Tech header */}
        <div style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:selC.bg,borderRadius:13,border:`1px solid ${selC.dot}30`,marginBottom:14 }}>
          <div style={{ width:46,height:46,borderRadius:"50%",background:selC.dot,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,color:"white",flexShrink:0 }}>{tinit(selTech?.name||"")}</div>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:15,fontWeight:800,color:selC.text }}>{selTech?.name}</div>
            <div style={{ fontSize:13,color:selC.text,opacity:.7,marginTop:1 }}>Sleep Technician</div>
          </div>
          <div style={{ display:"flex",gap:8,flexShrink:0 }}>
            {[[myDays.length,"เวร","#6d28d9","#dbeafe"],[confirmedShifts,"ยืนยัน","#059669","#d1fae5"],[totalCases,"case","#7c3aed","#ede9fe"]].map(([v,lb,col,bg])=>(
              <div key={lb} style={{ textAlign:"center",padding:"7px 11px",background:bg,borderRadius:10 }}>
                <div style={{ fontSize:18,fontWeight:800,color:col,lineHeight:1 }}>{v}</div>
                <div style={{ fontSize:11,color:col,opacity:.7,marginTop:2 }}>{lb}</div>
              </div>
            ))}
          </div>
        </div>

        {myDays.length===0 && (
          <div style={{ textAlign:"center",padding:"32px 20px",color:T.faint }}>
            <i className="ti ti-calendar-off" style={{ fontSize:30 }}></i>
            <div style={{ fontSize:15,marginTop:10,fontWeight:600,color:T.muted }}>ยังไม่มีเวรเดือนนี้</div>
          </div>
        )}

        {myDays.map(dateKey=>{
          const d=new Date(dateKey);
          const ok=(checkins[dateKey]||[]).includes(selId);
          const dayAppts=appointments.filter(a=>a.date===dateKey&&a.status!=="cancelled");
          const hospsToday=[...new Map(dayAppts.map(a=>[a.hospId,hospitals.find(h=>h.id===a.hospId)])).entries()].map(([,h])=>h).filter(Boolean);
          return (
            <div key={dateKey} style={{ background:T.card,border:ok?`1.5px solid #86efac`:`0.5px solid ${T.line}`,borderRadius:13,marginBottom:9,overflow:"hidden" }}>
              <div style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 14px",background:ok?"#f0fdf4":T.surf,borderBottom:`0.5px solid ${T.line}` }}>
                <div style={{ width:42,height:42,borderRadius:10,background:ok?"#d1fae5":selC.bg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <div style={{ fontSize:18,fontWeight:800,color:ok?"#166534":selC.text,lineHeight:1 }}>{d.getDate()}</div>
                  <div style={{ fontSize:12,color:ok?"#16a34a":selC.text }}>{DOW[d.getDay()]}</div>
                </div>
                <div style={{ flex:1 }}>
                  {hospsToday.map(h=>{
                    const c=hc(h.id,hospitals);
                    const cnt=dayAppts.filter(a=>a.hospId===h.id).length;
                    return (
                      <div key={h.id} style={{ display:"flex",alignItems:"center",gap:7,marginBottom:3 }}>
                        <span style={{ width:8,height:8,borderRadius:"50%",background:c.dot,flexShrink:0 }}></span>
                        <span style={{ fontSize:14,fontWeight:600,color:T.ink }}>{h.name}</span>
                        <span style={{ fontSize:13,fontWeight:700,color:c.text,marginLeft:"auto" }}>{cnt} case</span>
                      </div>
                    );
                  })}
                  {hospsToday.length===0&&<span style={{ fontSize:13,color:T.faint }}>ยังไม่มีนัด</span>}
                </div>
                {isAdmin&&(ok
                  ? <div style={{ display:"flex",alignItems:"center",gap:5,padding:"5px 10px",background:"#dcfce7",borderRadius:9,border:"1px solid #86efac",flexShrink:0 }}>
                      <i className="ti ti-check-circle" style={{ fontSize:15,color:"#166534" }}></i>
                      <span style={{ fontSize:13,fontWeight:700,color:"#166534" }}>ยืนยันแล้ว</span>
                      <button onClick={()=>toggleCheckin(dateKey,selId)} style={{ marginLeft:4,fontSize:12,padding:"1px 7px",borderRadius:6,border:"1px solid #86efac",background:"white",color:"#dc2626",cursor:"pointer" }}>ยก</button>
                    </div>
                  : <button onClick={()=>toggleCheckin(dateKey,selId)}
                      style={{ padding:"7px 13px",fontSize:13,fontWeight:700,borderRadius:9,background:T.blueL,color:T.blue,border:`1.5px solid ${T.blueMid}`,cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5,flexShrink:0 }}>
                      <i className="ti ti-check" style={{ fontSize:14 }}></i>ยืนยัน
                    </button>
                )}
                {!isAdmin&&ok&&<i className="ti ti-check-circle" style={{ fontSize:22,color:"#059669",flexShrink:0 }}></i>}
              </div>
              {dayAppts.length>0&&(
                <details>
                  <summary style={{ padding:"7px 14px",fontSize:13,color:T.muted,cursor:"pointer",listStyle:"none",display:"flex",alignItems:"center",gap:5,userSelect:"none" }}>
                    <i className="ti ti-users" style={{ fontSize:14 }}></i>รายชื่อผู้ป่วย ({dayAppts.length} ราย)
                    <i className="ti ti-chevron-down" style={{ fontSize:12,marginLeft:"auto" }}></i>
                  </summary>
                  <div style={{ padding:"4px 14px 10px",display:"flex",flexDirection:"column",gap:5 }}>
                    {dayAppts.map((a,i)=>{
                      const c=hc(a.hospId,hospitals); const h=hospitals.find(x=>x.id===a.hospId);
                      return (
                        <div key={a.id} style={{ display:"flex",alignItems:"center",gap:8,padding:"6px 10px",background:T.surf,borderRadius:9,border:`0.5px solid ${T.line}` }}>
                          <div style={{ width:18,height:18,borderRadius:"50%",background:c.bg,border:`0.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:c.text,flexShrink:0 }}>{i+1}</div>
                          <div style={{ flex:1,minWidth:0 }}>
                            <div style={{ fontSize:14,fontWeight:600,color:T.ink,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{a.name}</div>
                            <div style={{ fontSize:12,color:T.faint }}>HN {a.hn}</div>
                          </div>
                          <span style={{ fontSize:11,padding:"2px 7px",borderRadius:7,background:c.bg,color:c.text,flexShrink:0 }}>{h?.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Show team view for admin, always personal for tech
  const showTeam = isAdmin && mode==="team";

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", fontFamily:FONT }}>
      {/* Header */}
      <div style={{ padding:"12px 18px", background:T.card, borderBottom:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:10, flexShrink:0, flexWrap:"wrap" }}>
        {/* Mode toggle (Admin only) */}
        {isAdmin && (
          <div style={{ display:"flex", borderRadius:10, overflow:"hidden", border:`1px solid ${T.line}`, flexShrink:0 }}>
            {[["calendar","ti-calendar-month","ปฏิทิน"],["team","ti-users","ภาพรวมทีม"],["person","ti-user","รายบุคคล"]].map(([m,ic,lb])=>(
              <button key={m} onClick={()=>setMode(m)}
                style={{ padding:"8px 12px",fontSize:13,fontWeight:mode===m?700:400,background:mode===m?T.blue:"white",color:mode===m?"white":T.muted,border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5,transition:"all .1s" }}>
                <i className={`ti ${ic}`} style={{ fontSize:14 }}></i>{lb}
              </button>
            ))}
          </div>
        )}
        {/* Tech name for tech role */}
        {isTechRole && myTech && (
          <div style={{ display:"flex",alignItems:"center",gap:9 }}>
            <div style={{ width:32,height:32,borderRadius:"50%",background:selC.dot,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:"white" }}>{tinit(myTech.name)}</div>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy }}>{myTech.name}</div>
          </div>
        )}
        {/* Month nav */}
        <div style={{ display:"flex",alignItems:"center",gap:8,marginLeft:"auto" }}>
          <button onClick={prev} style={{ width:30,height:30,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.surf,color:T.muted,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center" }}>‹</button>
          <span style={{ fontSize:15,fontWeight:700,color:T.navy,minWidth:130,textAlign:"center" }}>{TMF[month]} {year+543}</span>
          <button onClick={next} style={{ width:30,height:30,border:`0.5px solid ${T.line}`,borderRadius:8,background:T.surf,color:T.muted,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center" }}>›</button>
        </div>
        {/* Summary chips */}
        <div style={{ display:"flex",gap:6 }}>
          <div style={{ padding:"4px 11px",borderRadius:9,background:"#dbeafe",display:"flex",alignItems:"center",gap:4 }}>
            <span style={{ fontSize:16,fontWeight:800,color:"#6d28d9" }}>{allDays.length}</span>
            <span style={{ fontSize:12,color:"#6d28d9",opacity:.75 }}>วันทำงาน</span>
          </div>
          <div style={{ padding:"4px 11px",borderRadius:9,background:"#ede9fe",display:"flex",alignItems:"center",gap:4 }}>
            <span style={{ fontSize:16,fontWeight:800,color:"#7c3aed" }}>{totalShifts}</span>
            <span style={{ fontSize:12,color:"#7c3aed",opacity:.75 }}>เวรรวม</span>
          </div>
        </div>
      </div>

      {/* Content */}
      {mode==="calendar" ? <CalendarView/> : (showTeam ? <TeamView/> : <PersonView/>)}
    </div>
  );
}


// ── Sales View ────────────────────────────────────────────────────────────────
function exportSalesExcel(sales, hospitals, mode, year, month, selHosp, salesName) {
  const TM = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  const header = ["ชื่อผู้ป่วย","HN","โรงพยาบาล","วันที่ซื้อ","รุ่น CPAP","ราคา (บาท)","ค่าคอม %","ค่าคอม (บาท)","สถานะบิล","Sales"];
  const rows = sales.map(a=>{
    const h=hospitals.find(x=>x.id===a.hospId);
    const p=a.cpapPurchase;
    const com=Math.round((p?.price||0)*(p?.commissionRate??2)/100);
    const billLabel=BILLING_STATUS.find(b=>b.key===(p?.billingStatus||"pending"))?.label||"ยังไม่วางบิล";
    return [a.name, a.hn, h?.name||"", p?.purchaseDate||a.date, p?.model||"", p?.price||0, p?.commissionRate??2, com, billLabel, p?.salesPerson||""];
  });
  const lines=[header,...rows].map(r=>r.map(c=>{ const s=String(c??""); return s.includes(",")? `"${s}"`:s; }).join(","));
  const periodLabel = mode==="month"?`${TM[month]}_${year+543}`:`ปี${year+543}`;
  const hospLabel   = selHosp==="all"?"ทุก_รพ":hospitals.find(h=>h.id===selHosp)?.short||selHosp;
  const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`Sales_${salesName}_${periodLabel}_${hospLabel}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function SalesView({ user, appointments, hospitals, salesList=[], setAppointments }) {
  const now   = new Date();
  const [year,  setYear]  = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [mode,  setMode]  = useState("month");
  const [selHosp, setSelHosp] = useState("all");
  const [selSales, setSelSales] = useState("all"); // filter by sales person

  const TMF=["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const TMS=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];

  const pfx = mode==="month"?`${year}-${String(month+1).padStart(2,"0")}`:`${year}`;

  // Filter
  const allSales = appointments.filter(a =>
    a.cpapPurchase?.price>0 &&
    a.status!=="cancelled" &&
    a.date.startsWith(pfx) &&
    (selHosp==="all"||a.hospId===selHosp) &&
    (selSales==="all"||a.cpapPurchase?.salesPerson===selSales)
  );

  // Stats
  const totalRevenue    = allSales.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0);
  const totalCommission = allSales.reduce((s,a)=>s+(a.cpapPurchase?.price||0)*(a.cpapPurchase?.commissionRate??2)/100,0);
  const billed   = allSales.filter(a=>a.cpapPurchase?.billingStatus==="billed");
  const paid     = allSales.filter(a=>a.cpapPurchase?.billingStatus==="paid");
  const pending  = allSales.filter(a=>!a.cpapPurchase?.billingStatus||a.cpapPurchase?.billingStatus==="pending");

  // Monthly trend
  const monthlyData = Array.from({length:12},(_,mi)=>{
    const mp=`${year}-${String(mi+1).padStart(2,"0")}`;
    const ms=appointments.filter(a=>a.cpapPurchase?.price>0&&a.status!=="cancelled"&&a.date.startsWith(mp)&&(selHosp==="all"||a.hospId===selHosp)&&(selSales==="all"||a.cpapPurchase?.salesPerson===selSales));
    return { label:TMS[mi], count:ms.length, revenue:ms.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0), commission:ms.reduce((s,a)=>s+(a.cpapPurchase?.price||0)*(a.cpapPurchase?.commissionRate??2)/100,0) };
  });
  const maxRev = Math.max(...monthlyData.map(m=>m.revenue),1);

  const prevP = ()=>mode==="month"?(month===0?(setMonth(11),setYear(y=>y-1)):setMonth(m=>m-1)):setYear(y=>y-1);
  const nextP = ()=>mode==="month"?(month===11?(setMonth(0),setYear(y=>y+1)):setMonth(m=>m+1)):setYear(y=>y+1);

  return (
    <div style={{ flex:1,overflowY:"auto",minHeight:0,fontFamily:FONT }}>
      <div style={{ maxWidth:900,margin:"0 auto",padding:"20px 24px",display:"flex",flexDirection:"column",gap:18 }}>

        {/* Controls */}
        <div style={{ display:"flex",alignItems:"center",gap:10,flexWrap:"wrap" }}>
          {/* Mode */}
          <div style={{ display:"flex",borderRadius:10,overflow:"hidden",border:`1px solid ${T.line}` }}>
            {["month","year"].map(m=>(
              <button key={m} onClick={()=>setMode(m)} style={{ padding:"8px 16px",fontSize:14,fontWeight:mode===m?700:400,background:mode===m?"#059669":"white",color:mode===m?"white":T.muted,border:"none",cursor:"pointer",fontFamily:FONT }}>
                {m==="month"?"รายเดือน":"รายปี"}
              </button>
            ))}
          </div>
          {/* Period */}
          <div style={{ display:"flex",alignItems:"center",gap:8 }}>
            <button onClick={prevP} style={{ width:30,height:30,border:`1px solid ${T.line}`,borderRadius:8,background:T.card,color:T.muted,cursor:"pointer",fontSize:16,...R,justifyContent:"center" }}>‹</button>
            <span style={{ fontSize:16,fontWeight:700,color:T.navy,minWidth:150,textAlign:"center" }}>{mode==="month"?`${TMF[month]} ${year+543}`:`ปี ${year+543}`}</span>
            <button onClick={nextP} style={{ width:30,height:30,border:`1px solid ${T.line}`,borderRadius:8,background:T.card,color:T.muted,cursor:"pointer",fontSize:16,...R,justifyContent:"center" }}>›</button>
          </div>
          {/* Hospital filter */}
          <select value={selHosp} onChange={e=>setSelHosp(e.target.value)}
            style={{ padding:"8px 12px",fontSize:14,border:`1px solid ${T.line}`,borderRadius:9,background:T.card,color:T.ink,fontFamily:FONT,flex:1,minWidth:150 }}>
            <option value="all">ทุก รพ.</option>
            {hospitals.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
          {/* Sales filter */}
          <select value={selSales} onChange={e=>setSelSales(e.target.value)}
            style={{ padding:"8px 12px",fontSize:14,border:`1px solid ${T.line}`,borderRadius:9,background:T.card,color:T.ink,fontFamily:FONT,flex:1,minWidth:150 }}>
            <option value="all">ทุก Sales</option>
            {salesList.map(s=><option key={s} value={s}>{s}</option>)}
          </select>
          {/* Export */}
          <button onClick={()=>exportSalesExcel(allSales,hospitals,mode,year,month,selHosp,selSales==="all"?"ทุก_Sales":selSales)}
            style={{ padding:"8px 14px",fontSize:14,fontWeight:700,borderRadius:9,background:"#059669",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6 }}>
            <i className="ti ti-file-spreadsheet" style={{ fontSize:15 }}></i>Export Excel
          </button>
        </div>

        {/* Selected Sales banner */}
        {selSales!=="all" && (
          <div style={{ padding:"12px 16px",background:"#d1fae5",borderRadius:12,display:"flex",alignItems:"center",gap:10 }}>
            <div style={{ width:40,height:40,borderRadius:"50%",background:"#059669",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
              <i className="ti ti-user-check" style={{ fontSize:20,color:"white" }}></i>
            </div>
            <div>
              <div style={{ fontSize:15,fontWeight:800,color:"#065f46" }}>{selSales}</div>
              <div style={{ fontSize:13,color:"#059669" }}>กรองเฉพาะยอดขายของ Sales คนนี้</div>
            </div>
            <button onClick={()=>setSelSales("all")} style={{ marginLeft:"auto",padding:"5px 12px",fontSize:13,borderRadius:8,border:"1px solid #86efac",background:"white",color:"#059669",cursor:"pointer" }}>ดูทั้งหมด</button>
          </div>
        )}

        {/* Summary cards */}
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12 }}>
          {[
            ["ti-shopping-cart","ขายทั้งหมด",allSales.length,"เครื่อง","#059669","#d1fae5"],
            ["ti-currency-baht","ยอดขายรวม",(totalRevenue/1000).toFixed(0)+"k","บาท","#1e40af","#dbeafe"],
            ["ti-percentage","ค่าคอมรวม",Math.round(totalCommission).toLocaleString(),"บาท","#7c3aed","#ede9fe"],
            ["ti-check","รับเงินแล้ว",paid.length,"เครื่อง","#059669","#d1fae5"],
          ].map(([ic,lb,val,unit,col,bg])=>(
            <div key={lb} style={{ padding:"14px 16px",background:bg,borderRadius:14,border:`0.5px solid ${col}20` }}>
              <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:6 }}>
                <i className={`ti ${ic}`} style={{ fontSize:18,color:col }}></i>
                <span style={{ fontSize:13,color:col,fontWeight:500 }}>{lb}</span>
              </div>
              <div style={{ fontSize:26,fontWeight:800,color:col,lineHeight:1 }}>{val}</div>
              <div style={{ fontSize:12,color:col,opacity:.7,marginTop:3 }}>{unit}</div>
            </div>
          ))}
        </div>

        {/* Billing status summary */}
        <div style={{ background:T.card,borderRadius:14,border:`0.5px solid ${T.line}`,padding:"16px 18px" }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:12,display:"flex",alignItems:"center",gap:8 }}>
            <i className="ti ti-file-invoice" style={{ fontSize:16,color:"#1e40af" }}></i>
            สถานะใบแจ้งหนี้
          </div>
          <div style={{ display:"flex",gap:10 }}>
            {[[pending,"ยังไม่วางบิล","#f59e0b","#fef9c3"],[billed,"วางบิลแล้ว","#1e40af","#dbeafe"],[paid,"รับเงินแล้ว","#059669","#d1fae5"]].map(([arr,lb,col,bg])=>(
              <div key={lb} style={{ flex:1,padding:"12px 14px",background:bg,borderRadius:11 }}>
                <div style={{ fontSize:22,fontWeight:800,color:col }}>{arr.length}</div>
                <div style={{ fontSize:13,color:col,opacity:.8,marginTop:2 }}>{lb}</div>
                <div style={{ fontSize:14,fontWeight:600,color:col,marginTop:3 }}>
                  {arr.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0).toLocaleString()} ฿
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Year bar chart */}
        {mode==="year" && (
          <div style={{ background:T.card,borderRadius:14,border:`0.5px solid ${T.line}`,padding:"16px 18px" }}>
            <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:14 }}>ยอดขายรายเดือน ปี {year+543}</div>
            <div style={{ display:"flex",alignItems:"flex-end",gap:4,height:120,paddingBottom:20,position:"relative" }}>
              {monthlyData.map((m,i)=>{
                const h=Math.round((m.revenue/maxRev)*90);
                const isNow=i===now.getMonth()&&year===now.getFullYear();
                return (
                  <div key={i} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center" }}>
                    {m.count>0&&<div style={{ fontSize:11,color:T.muted,marginBottom:2 }}>{m.count}ชิ้น</div>}
                    <div title={`${m.revenue.toLocaleString()} บาท`}
                      style={{ width:"100%",height:`${Math.max(h,2)}px`,background:isNow?"#059669":"#6ee7b7",borderRadius:"3px 3px 0 0",minHeight:3 }}/>
                    <div style={{ fontSize:11,color:isNow?"#059669":T.faint,marginTop:3,fontWeight:isNow?700:400 }}>{m.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sale list */}
        <div style={{ background:T.card,borderRadius:14,border:`0.5px solid ${T.line}`,overflow:"hidden" }}>
          <div style={{ padding:"14px 18px",borderBottom:`0.5px solid ${T.line}`,display:"flex",alignItems:"center",justifyContent:"space-between" }}>
            <div style={{ fontSize:14,fontWeight:700,color:T.navy }}>รายการขาย ({allSales.length} รายการ)</div>
          </div>
          {allSales.length===0 && (
            <div style={{ padding:"32px",textAlign:"center",color:T.faint,fontSize:14 }}>ไม่มีรายการขายในช่วงเวลานี้</div>
          )}
          {allSales.map(a=>{
            const h=hospitals.find(x=>x.id===a.hospId);
            const p=a.cpapPurchase||{};
            const com=Math.round((p.price||0)*(p.commissionRate??2)/100);
            const bs=BILLING_STATUS.find(b=>b.key===(p.billingStatus||"pending"))||BILLING_STATUS[0];
            return (
              <div key={a.id} style={{ padding:"13px 18px",borderBottom:`0.5px solid ${T.line}`,display:"flex",alignItems:"center",gap:14 }}>
                <div style={{ flex:1,minWidth:0 }}>
                  <div style={{ fontSize:14,fontWeight:700,color:T.navy }}>{a.name}</div>
                  <div style={{ fontSize:13,color:T.faint,marginTop:2 }}>HN {a.hn} · {h?.name||"—"} · {p.purchaseDate||a.date}</div>
                  <div style={{ fontSize:13,color:"#7c3aed",marginTop:2 }}>{p.model||"—"}</div>
                  <div style={{ fontSize:12,color:T.faint,marginTop:2 }}>Sales: {p.salesPerson||"—"}</div>
                </div>
                {/* Billing status badge */}
                <div style={{ padding:"5px 11px",borderRadius:20,background:bs.bg,border:`1px solid ${bs.color}40`,flexShrink:0 }}>
                  <span style={{ fontSize:13,fontWeight:700,color:bs.color }}>{bs.label}</span>
                </div>
                <div style={{ textAlign:"right",flexShrink:0 }}>
                  <div style={{ fontSize:16,fontWeight:800,color:"#059669" }}>{(p.price||0).toLocaleString()} ฿</div>
                  <div style={{ fontSize:13,color:"#7c3aed",marginTop:2 }}>คอม {com.toLocaleString()} ฿</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Per-hospital breakdown */}
        {selHosp==="all" && allSales.length>0 && (
          <div style={{ background:T.card,borderRadius:14,border:`0.5px solid ${T.line}`,padding:"16px 18px" }}>
            <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:12,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-building-hospital" style={{ fontSize:16,color:T.blue }}></i>
              แยกตาม รพ.
            </div>
            {hospitals.map(h=>{
              const hs=allSales.filter(a=>a.hospId===h.id);
              if(!hs.length) return null;
              const rev=hs.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0);
              const com=hs.reduce((s,a)=>s+Math.round((a.cpapPurchase?.price||0)*(a.cpapPurchase?.commissionRate??2)/100),0);
              const c=hc(h.id,hospitals);
              return (
                <div key={h.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"11px 14px",background:T.surf,borderRadius:11,marginBottom:6,border:`0.5px solid ${T.line}` }}>
                  <span style={{ width:10,height:10,borderRadius:"50%",background:c.dot,flexShrink:0 }}/>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14,fontWeight:600,color:T.ink }}>{h.name}</div>
                    <div style={{ fontSize:12,color:T.faint }}>{hs.length} เครื่อง</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:15,fontWeight:800,color:"#059669" }}>{rev.toLocaleString()} ฿</div>
                    <div style={{ fontSize:13,color:"#7c3aed" }}>คอม {com.toLocaleString()} ฿</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}

// ── Sales Patient View ────────────────────────────────────────────────────────
// ── CPAP Excel export helper ──────────────────────────────────────────────────
// ── Local-state sub-cards (prevent re-render on each keystroke) ───────────────

// TrialCard — local state, commit on blur
// ── แนบไฟล์ผลทดลอง (PDF / JPG / PNG) ────────────────────────────────────────────
const RESULT_MAX_PDF = 3*1024*1024;
function readResultFile(file) {
  return new Promise((resolve, reject) => {
    const isPdf = file.type==="application/pdf" || /\.pdf$/i.test(file.name);
    const isImg = /^image\//.test(file.type);
    if(!isPdf && !isImg) return reject(new Error("รองรับเฉพาะไฟล์ PDF, JPG, PNG"));
    if(isPdf && file.size>RESULT_MAX_PDF) return reject(new Error("ไฟล์ PDF ใหญ่เกิน 3 MB"));
    if(file.size>15*1024*1024) return reject(new Error("ไฟล์ใหญ่เกินไป"));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("อ่านไฟล์ไม่ได้"));
    fr.onload = () => {
      if(isPdf) return resolve({ name:file.name, type:"application/pdf", dataUrl:fr.result, at:new Date().toISOString() });
      const img = new Image();
      img.onerror = () => reject(new Error("อ่านรูปไม่ได้"));
      img.onload = () => {
        const MAX=1600, k=Math.min(1, MAX/Math.max(img.width,img.height));
        const c=document.createElement("canvas"); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
        c.getContext("2d").drawImage(img,0,0,c.width,c.height);
        resolve({ name:file.name.replace(/\.\w+$/,"")+".jpg", type:"image/jpeg", dataUrl:c.toDataURL("image/jpeg",0.8), at:new Date().toISOString() });
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

// สถานะการทดลองที่แสดงให้ รพ. เห็น
function TrialStatusBanner({ tr }) {
  if(!tr || !tr.trialDate) return null;
  const todayD = new Date(new Date().toISOString().split("T")[0]+"T00:00:00");
  const st = new Date(tr.trialDate+"T00:00:00");
  const en = tr.returnDate ? new Date(tr.returnDate+"T00:00:00") : null;
  let label, col, bg, icon;
  if(st>todayD) { label="เตรียมส่งมอบเครื่องทดลอง"; col="#d97706"; bg="#fef9c3"; icon="ti-package"; }
  else if(en && en<=todayD) { label="ทดลองเสร็จสิ้น — รับเครื่องคืนแล้ว"; col="#1e40af"; bg="#dbeafe"; icon="ti-check"; }
  else { label="อยู่ระหว่างทดลองกับ บริษัท สามเอ็น จำกัด"; col="#7c3aed"; bg="#ede9fe"; icon="ti-device-heart-monitor"; }
  const left = (en && en>todayD) ? Math.ceil((en-todayD)/86400000) : null;
  const ext = tr.extensions||[];
  return (
    <div style={{ padding:"8px 11px", borderRadius:9, background:bg, border:`1px solid ${col}40`, marginBottom:8 }}>
      <div style={{ fontSize:14, fontWeight:800, color:col, display:"flex", alignItems:"center", gap:6 }}>
        <i className={`ti ${icon}`} style={{ fontSize:14 }}></i>{label}
      </div>
      <div style={{ fontSize:13, color:col, marginTop:3 }}>
        ตั้งแต่ <b>{fmtReqDate(tr.trialDate)}</b>{tr.returnDate && <> ถึง <b>{fmtReqDate(tr.returnDate)}</b></>}
        {left!=null && <> · เหลืออีก <b>{left}</b> วัน</>}
        {ext.length>0 && <> · ขยายเวลาแล้ว <b>{ext.length}</b> ครั้ง</>}
      </div>
      {ext.length>0 && (
        <div style={{ fontSize:12, color:T.muted, marginTop:3 }}>
          {ext.map((x,i)=><div key={i}>ขยาย {i+1}: {fmtReqDate(x.from)} → {fmtReqDate(x.to)}{x.note?` (${x.note})`:""}</div>)}
        </div>
      )}
      {tr.hospMsg && <div style={{ fontSize:13, color:"#0f172a", marginTop:5, padding:"5px 8px", background:"rgba(255,255,255,.7)", borderRadius:7 }}>💬 {tr.hospMsg}</div>}
    </div>
  );
}

function downloadDataUrl(url, name) {
  try {
    const [header, b64] = url.split(",");
    const mime = header.match(/:(.*?);/)?.[1] || "application/octet-stream";
    const bin = atob(b64); const arr = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
    const u = URL.createObjectURL(new Blob([arr],{type:mime}));
    const a = document.createElement("a"); a.href=u; a.download=name||"file";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(u),4000);
  } catch(e) { alert("ดาวน์โหลดไม่สำเร็จ"); }
}

function TrialResultFiles({ tr }) {
  const files = [ ...((tr?.pdfDataUrl)?[{ name:tr.pdfFileName||"ผลทดลอง.pdf", type:"application/pdf", dataUrl:tr.pdfDataUrl }]:[]), ...(tr?.resultFiles||[]) ];
  if(!files.length) return null;
  const btn = (bg) => ({ padding:"5px 10px", fontSize:13, fontWeight:700, borderRadius:8, background:bg, color:"white", border:"none", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", gap:4 });
  return (
    <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:6 }}>
      <div style={{ fontSize:12, color:T.faint, fontWeight:600 }}>ผลการทดลองจาก 3N</div>
      {files.map((f,i)=>(
        <div key={i} style={{ display:"flex", alignItems:"center", gap:7, padding:"7px 10px", background:"#f0fdf4", border:"1px solid #86efac", borderRadius:9 }}>
          <i className={`ti ${f.type==="application/pdf"?"ti-file-type-pdf":"ti-photo"}`} style={{ fontSize:18, color:"#059669", flexShrink:0 }}></i>
          <span style={{ flex:1, minWidth:0, fontSize:13, fontWeight:600, color:"#166534", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span>
          <button onClick={()=>openPdfUrl(f.dataUrl,f.name)} style={btn("#dc2626")}><i className="ti ti-printer" style={{ fontSize:14 }}></i>ดู / Print</button>
          <button onClick={()=>downloadDataUrl(f.dataUrl,f.name)} style={btn("#059669")}><i className="ti ti-download" style={{ fontSize:14 }}></i>บันทึกไฟล์</button>
        </div>
      ))}
    </div>
  );
}

function TrialSalesControls({ tr, idx, onUpdate, returnDate, setReturn }) {
  const [extOpen, setExtOpen] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [extNote, setExtNote] = useState("");
  const [msg, setMsg] = useState(tr.hospMsg||"");
  const [fileErr, setFileErr] = useState("");
  const [saved, setSaved] = useState(false);
  const IS={width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box",fontFamily:"inherit"};
  const doExtend = () => {
    if(!newDate) return;
    const ext = [...(tr.extensions||[]), { from:returnDate||tr.returnDate||"", to:newDate, note:extNote.trim(), at:new Date().toISOString() }];
    onUpdate(idx,"extensions",ext);
    onUpdate(idx,"returnDate",newDate);
    setReturn(newDate); setExtOpen(false); setNewDate(""); setExtNote("");
  };
  const addFiles = async (e) => {
    const list = Array.from(e.target.files||[]); e.target.value="";
    setFileErr("");
    let cur = [...(tr.resultFiles||[])];
    for(const f of list) {
      try { cur = [...cur, await readResultFile(f)]; } catch(err) { setFileErr(f.name+": "+err.message); }
    }
    onUpdate(idx,"resultFiles",cur);
  };
  const files = tr.resultFiles||[];
  return (
    <div style={{ marginTop:10, paddingTop:10, borderTop:"1px dashed #ddd6fe", display:"flex", flexDirection:"column", gap:8 }}>
      <TrialStatusBanner tr={{ ...tr, returnDate:returnDate||tr.returnDate }} />
      <div>
        <div style={{ fontSize:12, color:"#7c3aed", fontWeight:600, marginBottom:3 }}>💬 ข้อความถึง รพ. (แสดงในหน้าสถานะของ รพ.)</div>
        <div style={{ display:"flex", gap:6 }}>
          <input value={msg} onChange={e=>{setMsg(e.target.value); setSaved(false);}} onBlur={()=>onUpdate(idx,"hospMsg",msg)} placeholder="เช่น ส่งเครื่องแล้ว ผู้ป่วยใช้ได้ดี นัดเก็บเครื่อง..." style={IS}/>
          <button onClick={()=>{ onUpdate(idx,"hospMsg",msg); setSaved(true); setTimeout(()=>setSaved(false),3000); }}
            style={{ padding:"0 14px", borderRadius:8, border:"none", background:saved?"#059669":"#7c3aed", color:"white", fontSize:14, fontWeight:700, cursor:"pointer", fontFamily:FONT, whiteSpace:"nowrap" }}>
            {saved?"✓ บันทึกแล้ว":"บันทึก"}
          </button>
        </div>
      </div>
      <div>
        {!extOpen ? (
          <button onClick={()=>setExtOpen(true)} style={{ padding:"6px 12px", fontSize:13, fontWeight:700, borderRadius:8, border:"1px solid #a78bfa", background:"#f5f3ff", color:"#6d28d9", cursor:"pointer", fontFamily:FONT, display:"flex", alignItems:"center", gap:5 }}>
            <i className="ti ti-calendar-plus" style={{ fontSize:14 }}></i>ขยายการทดลอง{(tr.extensions||[]).length>0?` (ขยายแล้ว ${(tr.extensions||[]).length} ครั้ง)`:""}
          </button>
        ) : (
          <div style={{ padding:10, background:"#faf5ff", borderRadius:9, border:"1px solid #ddd6fe", display:"flex", flexDirection:"column", gap:7 }}>
            <div style={{ fontSize:13, fontWeight:700, color:"#6d28d9" }}>ขยายการทดลอง (กำหนดคืนเดิม: {fmtReqDate(returnDate||tr.returnDate)})</div>
            <input type="date" value={newDate} min={returnDate||tr.returnDate||undefined} onChange={e=>setNewDate(e.target.value)} style={IS}/>
            <input value={extNote} onChange={e=>setExtNote(e.target.value)} placeholder="เหตุผล (ไม่บังคับ) เช่น ผู้ป่วยขอทดลองเพิ่ม" style={IS}/>
            <div style={{ display:"flex", gap:6 }}>
              <button onClick={doExtend} disabled={!newDate} style={{ padding:"6px 14px", fontSize:13, fontWeight:700, borderRadius:8, border:"none", background:newDate?"#7c3aed":"#cbd5e1", color:"white", cursor:newDate?"pointer":"default", fontFamily:FONT }}>บันทึกการขยาย</button>
              <button onClick={()=>setExtOpen(false)} style={{ padding:"6px 12px", fontSize:13, borderRadius:8, border:"1px solid #e2e8f0", background:"white", color:"#64748b", cursor:"pointer", fontFamily:FONT }}>ยกเลิก</button>
            </div>
          </div>
        )}
      </div>
      <div>
        <div style={{ fontSize:12, color:"#059669", fontWeight:600, marginBottom:4 }}>📎 แนบผลการทดลองให้ รพ. (PDF / JPG / PNG)</div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, alignItems:"center" }}>
          {files.map((f,i)=>(
            <span key={i} style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"4px 8px", borderRadius:8, background:"#f0fdf4", border:"1px solid #86efac", fontSize:13, color:"#166534" }}>
              <span onClick={()=>openPdfUrl(f.dataUrl,f.name)} style={{ cursor:"pointer", textDecoration:"underline" }}>{f.name.length>20?f.name.slice(0,18)+"…":f.name}</span>
              <span onClick={()=>onUpdate(idx,"resultFiles",files.filter((_,j)=>j!==i))} style={{ cursor:"pointer", color:"#dc2626", fontWeight:800 }}>×</span>
            </span>
          ))}
          <label style={{ padding:"5px 12px", fontSize:13, fontWeight:700, borderRadius:8, border:"1px dashed #059669", color:"#059669", cursor:"pointer", background:"white" }}>
            + เพิ่มไฟล์
            <input type="file" accept=".pdf,image/*" multiple onChange={addFiles} style={{ display:"none" }}/>
          </label>
        </div>
        {fileErr && <div style={{ fontSize:13, color:"#dc2626", marginTop:4 }}>{fileErr}</div>}
      </div>
    </div>
  );
}

function TrialCard({ a, idx, tr, onUpdate, onRemove }) {
  const [form, setForm] = useState({
    model:     tr.model||"",
    serialNo:  tr.serialNo||"",
    dn:        tr.dn||"",
    maskModel: tr.maskModel||"",
    maskOther: tr.maskOther||"",
    maskSize:  tr.maskSize||"",
    trialDate: tr.trialDate||"",
    returnDate:tr.returnDate||"",
    note:      tr.note||"",
  });
  // keep in sync if parent changes
  const setF = (k,v) => { const next={...form,[k]:v}; setForm(next); onUpdate(idx,k,v); };
  const IS={width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box",fontFamily:"inherit"};
  const today=new Date().toISOString().split("T")[0];
  return (
    <div style={{padding:"12px",background:"white",borderRadius:11,border:"1px solid #ede9fe",marginBottom:8}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:9}}>
        <span style={{fontSize:13,fontWeight:700,color:"#7c3aed",minWidth:54}}>รุ่นที่ {idx+1}</span>
        <select value={form.model} onChange={e=>setF("model",e.target.value)}
          style={{flex:1,...IS,border:"1.5px solid #a78bfa",fontWeight:600}}>
          <option value="">— เลือกรุ่น CPAP/BiPAP —</option>
          {CPAP_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
        </select>
        {onRemove && <button onClick={onRemove} style={{width:26,height:26,border:"0.5px solid #fecaca",borderRadius:7,background:"#fef2f2",color:"#dc2626",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0}}><i className="ti ti-x"></i></button>}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
        <div>
          <div style={{fontSize:12,color:"#7c3aed",fontWeight:600,marginBottom:3}}>Serial No. (S/N)</div>
          <input value={form.serialNo} onChange={e=>setF("serialNo",e.target.value)} placeholder="SN-XXXXXXXX" style={{...IS,fontFamily:"monospace"}}/>
        </div>
        <div>
          <div style={{fontSize:12,color:"#7c3aed",fontWeight:600,marginBottom:3}}>DN (Delivery Note)</div>
          <input value={form.dn} onChange={e=>setF("dn",e.target.value)} placeholder="DN-XXXX" style={{...IS,fontFamily:"monospace"}}/>
        </div>
      </div>
      <div style={{marginBottom:8}}>
        <div style={{fontSize:12,color:"#7c3aed",fontWeight:600,marginBottom:3}}>รุ่น Mask</div>
        <div style={{display:"flex",gap:7}}>
          <select value={form.maskModel} onChange={e=>setF("maskModel",e.target.value)} style={{flex:1,...IS}}>
            <option value="">— เลือก Mask —</option>
            {MASK_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
          </select>
          {form.maskModel!=="อื่นๆ (พิมพ์เอง)" && (
            <select value={form.maskSize} onChange={e=>setF("maskSize",e.target.value)} style={{...IS,minWidth:80,flex:"none"}}>
              <option value="">ขนาด</option>
              {MASK_SIZES.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          )}
        </div>
        {form.maskModel==="อื่นๆ (พิมพ์เอง)" && (
          <input value={form.maskOther} onChange={e=>setF("maskOther",e.target.value)} placeholder="ระบุรุ่น Mask..." style={{...IS,marginTop:6}}/>
        )}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <div>
          <div style={{fontSize:12,color:"#059669",fontWeight:600,marginBottom:3}}>📅 วันเริ่มทดลอง</div>
          <input type="date" value={form.trialDate} onChange={e=>setF("trialDate",e.target.value)} style={{...IS,border:"1px solid #86efac"}}/>
        </div>
        <div>
          <div style={{fontSize:12,color:"#dc2626",fontWeight:600,marginBottom:3}}>📅 วันกำหนดคืนเครื่อง</div>
          <input type="date" value={form.returnDate} onChange={e=>setF("returnDate",e.target.value)} style={{...IS,border:"1px solid #fca5a5"}}/>
        </div>
      </div>
      <TrialSalesControls tr={tr} idx={idx} onUpdate={onUpdate} returnDate={form.returnDate} setReturn={v=>setForm(f=>({...f,returnDate:v}))} />
      {form.returnDate && form.returnDate<=today && (
        <div style={{marginTop:7,padding:"5px 10px",background:"#dbeafe",borderRadius:8,fontSize:13,color:"#1e40af",fontWeight:600,display:"flex",alignItems:"center",gap:5}}>
          <i className="ti ti-check" style={{fontSize:13}}></i>คืนเครื่องแล้ว {form.returnDate} — รอซื้อเครื่อง
        </div>
      )}
    </div>
  );
}

// PurchaseCard — local state for waiting_buy form
function TrialActionBar({ a, onAddModel, onBack, onCancel }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const btn = (bd,bg,col) => ({ padding:"6px 12px", fontSize:13, fontWeight:700, borderRadius:8, border:`1px solid ${bd}`, background:bg, color:col, cursor:"pointer", fontFamily:FONT });
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
        <button onClick={onAddModel} style={btn("#a78bfa","#f5f3ff","#6d28d9")}>+ เพิ่มรุ่นเครื่อง</button>
        <button onClick={onBack} style={btn("#cbd5e1","#f8fafc","#475569")}>◀ ย้อนกลับไป รอทดลอง</button>
        <button onClick={()=>setCancelOpen(o=>!o)} style={btn("#fecaca","#fef2f2","#dc2626")}>ยกเลิกการทดลอง</button>
      </div>
      {cancelOpen && (
        <div style={{ padding:10, background:"#fef2f2", border:"1px solid #fecaca", borderRadius:9, display:"flex", gap:7, flexWrap:"wrap" }}>
          <input value={reason} onChange={e=>setReason(e.target.value)} placeholder="เหตุผลที่ยกเลิก เช่น ผู้ป่วยไม่สะดวก / ซื้อกับบริษัทอื่น"
            style={{ flex:1, minWidth:180, padding:"7px 10px", fontSize:14, border:"1px solid #fca5a5", borderRadius:8, outline:"none", fontFamily:FONT }}/>
          <button onClick={()=>{ onCancel(reason.trim()); setCancelOpen(false); }} style={btn("#dc2626","#dc2626","white")}>ยืนยันยกเลิก</button>
          <button onClick={()=>setCancelOpen(false)} style={btn("#e2e8f0","white","#64748b")}>ไม่ยกเลิก</button>
        </div>
      )}
    </div>
  );
}

function PurchaseCard({ a, hospitals, isAdmin, salesList=[], onDecision, onPurchaseChange, onUndo, onOtherBuy, onBackToTrial }) {
  const [open, setOpen] = useState(false); // ปิดเป็น default — คลิกเพื่อเปิด form
  const [form, setForm] = useState(a.cpapPurchase||{});
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const commit = (k,v) => { const next={...form,[k]:v}; setForm(next); onPurchaseChange(a.id,next); };
  // ร่างการเลือก — ยังไม่เปลี่ยนสถานะจริงจนกว่าจะกด "บันทึก"
  const committedDec = ["purchased_after_trial","purchase_direct","purchase_other"].includes(a.cpapDecision) ? a.cpapDecision : "";
  const [dec, setDec]     = useState(committedDec);
  const [other, setOther] = useState(a.cpapOtherBuy||{company:"",note:""});
  const [justSaved, setJustSaved] = useState(false);
  useEffect(()=>{ setDec(committedDec); },[a.cpapDecision]);
  const dirty = !!dec && (dec!==committedDec || (dec==="purchase_other" && JSON.stringify(other)!==JSON.stringify(a.cpapOtherBuy||{company:"",note:""})));
  const saveDecision = () => {
    if(dec==="purchase_other") onOtherBuy&&onOtherBuy(a.id,other);
    onDecision(a.id,dec);
    setJustSaved(true); setTimeout(()=>setJustSaved(false),2500);
  };
  const h=hospitals.find(x=>x.id===a.hospId);
  const c=hc(a.hospId,hospitals);
  const trials=(a.cpapTrials||[]).filter(t=>t.model);
  const com=Math.round((form.price||0)*(form.commissionRate??2)/100);
  const IS={width:"100%",padding:"8px 11px",fontSize:14,border:"1px solid #86efac",borderRadius:9,outline:"none",background:"white",color:"#111827",boxSizing:"border-box",fontFamily:"inherit"};
  return (
    <div style={{background:"white",border:"1.5px solid #bfdbfe",borderRadius:14}}>
      {/* ── Summary header — คลิกเพื่อขยาย/ย่อ form ── */}
      <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"#eff6ff",borderRadius:open?"14px 14px 0 0":"14px",cursor:"pointer",userSelect:"none"}}>
        <div style={{width:38,height:38,borderRadius:10,background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:800,color:c.text,flexShrink:0}}>
          {(a.name||"?")[0]}
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>{a.name}</div>
          <div style={{fontSize:13,color:"#64748b"}}>HN {a.hn} · {h?.name}</div>
          <div style={{display:"flex",gap:5,flexWrap:"wrap",marginTop:3}}>
            {trials.map((tr,i)=>(
              <span key={i} style={{fontSize:12,padding:"2px 7px",borderRadius:7,background:"#ede9fe",color:"#7c3aed",fontWeight:600}}>
                {(tr.model||"").split(" ").slice(0,3).join(" ")}
              </span>
            ))}
          </div>
        </div>
        <div style={{textAlign:"right",flexShrink:0,marginRight:4}}>
          {form.price>0 && <div style={{fontSize:16,fontWeight:800,color:"#059669"}}>{Number(form.price).toLocaleString()} ฿</div>}
          <div style={{fontSize:12,color:"#1e40af",marginTop:2}}>{open?"▲ ปิด":"▼ กรอกข้อมูลการซื้อ"}</div>
          {!committedDec && onBackToTrial && (
            <button onClick={e=>{e.stopPropagation();onBackToTrial(a.id);}}
              style={{marginTop:6,padding:"4px 10px",fontSize:12,fontWeight:700,borderRadius:8,border:"1px solid #c4b5fd",background:"#f5f3ff",color:"#6d28d9",cursor:"pointer",fontFamily:FONT}}>
              ◀ ย้อนกลับไป กำลังทดลอง
            </button>
          )}
          {committedDec && onUndo && (
            <button onClick={e=>{e.stopPropagation();onUndo(a.id);}}
              style={{marginTop:6,padding:"4px 10px",fontSize:12,fontWeight:700,borderRadius:8,border:"1px solid #cbd5e1",background:"#f8fafc",color:"#475569",cursor:"pointer",fontFamily:FONT}}>
              ◀ ย้อนกลับไป รอซื้อเครื่อง
            </button>
          )}
        </div>
      </div>

      {/* ── Expandable form ── */}
      {open && (
      <div style={{padding:"14px 16px",display:"flex",flexDirection:"column",gap:10,borderTop:"1px solid #dbeafe"}}>
        <div style={{fontSize:13,fontWeight:700,color:"#1e40af",display:"flex",alignItems:"center",gap:6}}>
          <i className="ti ti-shopping-cart" style={{fontSize:14}}></i>บันทึกการซื้อ
        </div>
        <div style={{display:"flex",gap:7}}>
          {[["purchased_after_trial","ซื้อหลังทดลอง","#059669","#d1fae5"],["purchase_other","ซื้อกับบริษัทอื่น","#c2410c","#ffedd5"],...(a.cpapDecision==="purchase_direct"?[["purchase_direct","ซื้อโดยไม่ทดลอง","#7c3aed","#ede9fe"]]:[])].map(([key,lb,col,bg])=>(
            <button key={key} onClick={()=>setDec(key)}
              style={{flex:1,padding:"9px",fontSize:14,fontWeight:700,borderRadius:9,border:`2px solid ${dec===key?col:"#e2e8f0"}`,background:dec===key?bg:"white",color:dec===key?col:"#64748b",cursor:"pointer",fontFamily:"inherit"}}>
              {lb}
            </button>
          ))}
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
          {dec && (
            <button onClick={saveDecision} disabled={!dirty}
              style={{padding:"8px 18px",fontSize:14,fontWeight:800,borderRadius:9,border:"none",background:dirty?"#059669":"#cbd5e1",color:"white",cursor:dirty?"pointer":"default",fontFamily:FONT}}>
              {dirty?(dec==="purchase_other"?"บันทึก → ซื้อกับบริษัทอื่น":"บันทึก → ซื้อแล้ว"):"✓ บันทึกแล้ว"}
            </button>
          )}
          {justSaved && <span style={{fontSize:13,color:"#059669",fontWeight:700}}>บันทึกเรียบร้อย</span>}
          {committedDec && onUndo && (
            <button onClick={()=>onUndo(a.id)}
              style={{padding:"7px 12px",fontSize:13,fontWeight:700,borderRadius:8,border:"1px solid #cbd5e1",background:"#f8fafc",color:"#475569",cursor:"pointer",fontFamily:FONT}}>
              ◀ ย้อนกลับไป "รอซื้อเครื่อง"
            </button>
          )}
        </div>
        {!committedDec && onBackToTrial && (
          <button onClick={()=>onBackToTrial(a.id)}
            style={{alignSelf:"flex-start",padding:"7px 12px",fontSize:13,fontWeight:700,borderRadius:8,border:"1px solid #c4b5fd",background:"#f5f3ff",color:"#6d28d9",cursor:"pointer",fontFamily:FONT}}>
            ◀ ย้อนกลับไป "กำลังทดลอง"
          </button>
        )}
        {!committedDec && <div style={{fontSize:12,color:"#94a3b8"}}>เลือกสถานะ → กรอกข้อมูล → กดบันทึก จึงจะย้ายผู้ป่วยไปขั้นถัดไป</div>}
        {dec==="purchase_other" ? (
          <div style={{padding:"12px 14px",background:"#fff7ed",border:"1px solid #fed7aa",borderRadius:10,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{fontSize:14,fontWeight:700,color:"#c2410c"}}>ผู้ป่วยซื้อเครื่องกับบริษัทอื่น (ไม่นับเป็นยอดขาย 3N)</div>
            <input value={other.company||""} onChange={e=>setOther(o=>({...o,company:e.target.value}))} placeholder="บริษัทที่ผู้ป่วยซื้อ เช่น HN care, Med Tech..." style={IS}/>
            <input value={other.note||""} onChange={e=>setOther(o=>({...o,note:e.target.value}))} placeholder="รุ่น / เหตุผล (ถ้าทราบ) เช่น ราคาถูกกว่า" style={IS}/>
          </div>
        ) : (<>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>รุ่นที่ซื้อ</div>
            <select value={form.model||""} onChange={e=>commit("model",e.target.value)} style={IS}>
              <option value="">— เลือกรุ่น —</option>
              {CPAP_MODELS.filter(m=>m!=="อื่นๆ").map(m=><option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>S/N เครื่องที่ขาย</div>
            <input value={form.serialNo||""} onChange={e=>set("serialNo",e.target.value)} onBlur={e=>commit("serialNo",e.target.value)} placeholder="SN-XXXXXXXX"
              style={{...IS,fontFamily:"monospace"}}/>
          </div>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>DN ขาย</div>
            <input value={form.dn||""} onChange={e=>set("dn",e.target.value)} onBlur={e=>commit("dn",e.target.value)} placeholder="DN-XXXX"
              style={{...IS,fontFamily:"monospace"}}/>
          </div>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>ราคาขาย (บาท)</div>
            <input type="number" value={form.price||""} onChange={e=>set("price",e.target.value)} onBlur={e=>commit("price",Number(e.target.value))} placeholder="45000"
              style={{...IS,fontSize:17,fontWeight:700,color:"#059669"}}/>
          </div>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>รุ่น Mask ที่ซื้อ</div>
            <select value={form.maskModel||""} onChange={e=>commit("maskModel",e.target.value)} style={IS}>
              <option value="">—</option>
              {MASK_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>วันที่ขาย</div>
            <input type="date" value={form.purchaseDate||""} onChange={e=>commit("purchaseDate",e.target.value)} style={IS}/>
          </div>
          {form.maskModel==="อื่นๆ (พิมพ์เอง)" && (
            <div style={{gridColumn:"1/-1"}}>
              <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>ระบุรุ่น Mask</div>
              <input value={form.maskOther||""} onChange={e=>set("maskOther",e.target.value)} onBlur={e=>commit("maskOther",e.target.value)} placeholder="พิมพ์ชื่อ Mask..." style={IS}/>
            </div>
          )}
          {isAdmin && (
            <div>
              <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>ค่าคอม %</div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="number" value={form.commissionRate??2} onChange={e=>set("commissionRate",e.target.value)} onBlur={e=>commit("commissionRate",Number(e.target.value))}
                  style={{...IS,width:60}}/>
                <span style={{fontSize:14,color:"#7c3aed",fontWeight:700}}>{com.toLocaleString()} ฿</span>
              </div>
            </div>
          )}
          {/* Sales person selector — always visible */}
          <div style={{gridColumn:"1/-1"}}>
            <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:4}}>Sales ที่รับผิดชอบ</div>
            <select value={form.salesPerson||""} onChange={e=>commit("salesPerson",e.target.value)} style={{...IS,border:"1px solid #86efac"}}>
              <option value="">— เลือกชื่อ Sales —</option>
              {salesList.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        {(form.price>0) && (
          <div style={{padding:"9px 13px",background:"#dcfce7",borderRadius:9,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <span style={{fontSize:14,color:"#166534",fontWeight:600}}>ราคา: {Number(form.price||0).toLocaleString()} ฿</span>
            {isAdmin&&<span style={{fontSize:14,fontWeight:700,color:"#7c3aed"}}>คอม: {com.toLocaleString()} ฿</span>}
          </div>
        )}
        {/* ── Trial Result PDF ── */}
        <div style={{marginTop:4}}>
          <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:6,display:"flex",alignItems:"center",gap:5}}>
            <i className="ti ti-file-type-pdf" style={{fontSize:15,color:"#dc2626"}}></i>
            📊 รายงานเครื่องทดลอง (Trial Report)
          </div>
          {form.trialPdfDataUrl ? (
            <div style={{padding:"9px 12px",background:"#f0fdf4",borderRadius:10,border:"1px solid #86efac",display:"flex",alignItems:"center",gap:9}}>
              <i className="ti ti-file-check" style={{fontSize:20,color:"#059669",flexShrink:0}}></i>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:700,color:"#166534",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{form.trialPdfFileName}</div>
                <div style={{fontSize:12,color:"#059669",marginTop:1}}>แนบแล้ว ✓ — รพ. สามารถ Print ได้</div>
              </div>
              <button onClick={()=>openPdfUrl(form.trialPdfDataUrl,form.trialPdfFileName)}
                style={{padding:"5px 11px",fontSize:13,fontWeight:700,borderRadius:8,background:"#059669",color:"white",border:"none",cursor:"pointer",flexShrink:0}}>
                <i className="ti ti-printer" style={{marginRight:4}}></i>Print
              </button>
              <button onClick={()=>commit("trialPdfDataUrl","")}
                style={{padding:"5px 9px",fontSize:13,borderRadius:8,border:"1px solid #fecaca",background:"white",color:"#dc2626",cursor:"pointer",flexShrink:0}}>ลบ</button>
            </div>
          ) : (
            <label style={{display:"flex",alignItems:"center",gap:9,padding:"11px 14px",borderRadius:10,border:"1.5px dashed #cbd5e1",background:"#f8fafc",cursor:"pointer"}}>
              <i className="ti ti-upload" style={{fontSize:18,color:"#94a3b8"}}></i>
              <span style={{fontSize:13,color:"#64748b"}}>คลิกเพื่อแนบ Trial Report PDF</span>
              <input type="file" accept=".pdf,application/pdf" style={{display:"none"}} onChange={e=>{
                const file=e.target.files?.[0]; if(!file) return;
                const reader=new FileReader();
                reader.onload=ev=>{ const next={...form,trialPdfDataUrl:ev.target.result,trialPdfFileName:file.name}; setForm(next); onPurchaseChange(a.id,next); };
                reader.readAsDataURL(file); e.target.value="";
              }}/>
            </label>
          )}
        </div>

        {/* ── Sleep Report PDF — แนบสำหรับให้ รพ. Print ── */}
        <div style={{marginTop:4}}>
          <div style={{fontSize:13,color:"#64748b",fontWeight:600,marginBottom:6,display:"flex",alignItems:"center",gap:5}}>
            <i className="ti ti-file-analytics" style={{fontSize:15,color:"#6d28d9"}}></i>
            🩺 ผล Sleep Report (แนบเพื่อให้พยาบาล Print)
          </div>
          {form.sleepReportPdfUrl ? (
            <div style={{padding:"9px 12px",background:"#eff6ff",borderRadius:10,border:"1px solid #bfdbfe",display:"flex",alignItems:"center",gap:9}}>
              <i className="ti ti-file-check" style={{fontSize:20,color:"#6d28d9",flexShrink:0}}></i>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:700,color:"#1e40af",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{form.sleepReportPdfName||"Sleep Report.pdf"}</div>
                <div style={{fontSize:12,color:"#7c3aed",marginTop:1}}>แนบแล้ว ✓ — พยาบาลสามารถ Print ได้</div>
              </div>
              <button onClick={()=>openPdfUrl(form.sleepReportPdfUrl,form.sleepReportPdfName||"Sleep_Report.pdf")}
                style={{padding:"5px 11px",fontSize:13,fontWeight:700,borderRadius:8,background:"#6d28d9",color:"white",border:"none",cursor:"pointer",flexShrink:0}}>
                <i className="ti ti-printer" style={{marginRight:4}}></i>Print
              </button>
              <button onClick={()=>commit("sleepReportPdfUrl","")}
                style={{padding:"5px 9px",fontSize:13,borderRadius:8,border:"1px solid #fecaca",background:"white",color:"#dc2626",cursor:"pointer",flexShrink:0}}>ลบ</button>
            </div>
          ) : (
            <label style={{display:"flex",alignItems:"center",gap:9,padding:"11px 14px",borderRadius:10,border:"1.5px dashed #bfdbfe",background:"#eff6ff",cursor:"pointer"}}>
              <i className="ti ti-upload" style={{fontSize:18,color:"#93c5fd"}}></i>
              <span style={{fontSize:13,color:"#1e40af"}}>คลิกเพื่อแนบ Sleep Report PDF</span>
              <input type="file" accept=".pdf,application/pdf" style={{display:"none"}} onChange={e=>{
                const file=e.target.files?.[0]; if(!file) return;
                const reader=new FileReader();
                reader.onload=ev=>{ const next={...form,sleepReportPdfUrl:ev.target.result,sleepReportPdfName:file.name}; setForm(next); onPurchaseChange(a.id,next); };
                reader.readAsDataURL(file); e.target.value="";
              }}/>
            </label>
          )}
        </div>
        </>)}
      </div>
      )}
    </div>
  );
}
// ── Excel export using HTML table (opens correctly in Thai Excel) ─────────────
function exportToXLS(header, rows, filename) {
  const escape = s => String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const thCells = header.map(h=>`<th style="background:#1d4ed8;color:white;font-weight:bold;padding:6px 10px;border:1px solid #ddd">${escape(h)}</th>`).join("");
  const rowsHTML = rows.map((r,i)=>
    `<tr style="background:${i%2===0?"#f8fafc":"white"}">${r.map(c=>`<td style="padding:5px 10px;border:1px solid #e2e8f0">${escape(c)}</td>`).join("")}</tr>`
  ).join("");
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escape(filename)}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table>${"<tr>"+thCells+"</tr>"}${rowsHTML}</table></body></html>`;
  const blob = new Blob(["\uFEFF"+html], {type:"application/vnd.ms-excel;charset=utf-8"});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href=url; a.download=`${filename}.xls`; a.click();
  URL.revokeObjectURL(url);
}

function exportCpapExcel(rows, filename) {
  if(!rows||rows.length<2) return;
  exportToXLS(rows[0], rows.slice(1), filename);
}

// ── PurchasedCard — collapsed by default, click to expand ─────────────────────
function PurchasedCard({ a, h, c, purch, billing, com, isAdmin, salesList=[], onDecision, onPurchaseChange, onUndo, onOtherBuy, onBackToTrial }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{background:"white",border:"1.5px solid #86efac",borderRadius:14,overflow:"hidden",transition:"box-shadow .15s"}}>
      {/* Clickable summary header */}
      <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:12,padding:"13px 16px",background:"#f0fdf4",cursor:"pointer",userSelect:"none"}}>
        <div style={{width:42,height:42,borderRadius:12,background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,color:c.text,flexShrink:0}}>
          {(a.name||"?")[0]}
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>{a.name}</div>
          <div style={{fontSize:13,color:"#64748b",marginTop:2}}>HN {a.hn} · {h?.name}</div>
          <div style={{display:"flex",gap:6,marginTop:4,flexWrap:"wrap"}}>
            {purch.model && <span style={{fontSize:13,fontWeight:600,color:"#059669"}}>{purch.model}</span>}
            {purch.serialNo && <span style={{fontSize:12,padding:"1px 7px",borderRadius:7,background:"#f1f5f9",color:"#475569",fontFamily:"monospace"}}>{purch.serialNo}</span>}
          </div>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <div style={{fontSize:18,fontWeight:800,color:"#059669",lineHeight:1}}>{(purch.price||0).toLocaleString()} ฿</div>
          {isAdmin&&<div style={{fontSize:12,color:"#7c3aed",marginTop:2}}>คอม {com.toLocaleString()} ฿</div>}
          <div style={{fontSize:12,padding:"2px 9px",borderRadius:8,background:billing.bg,color:billing.color,fontWeight:600,marginTop:4,display:"inline-block"}}>{billing.label}</div>
        </div>
        <i className={`ti ti-chevron-${open?"up":"down"}`} style={{fontSize:15,color:"#64748b",flexShrink:0,marginLeft:4}}></i>
      </div>
      {/* Expandable edit form */}
      {open && (
        <PurchaseCard
          a={a}
          hospitals={[h].filter(Boolean)}
          isAdmin={isAdmin}
          salesList={salesList}
          onDecision={onDecision}
          onPurchaseChange={onPurchaseChange}
          onUndo={onUndo}
          onOtherBuy={onOtherBuy}
          onBackToTrial={onBackToTrial}
        />
      )}
    </div>
  );
}

// ── Hospital CPAP-Only View — Status + Print PDF only ─────────────────────────
// ── ใบขอทดลองเครื่อง CPAP (รพ. CPAP-only กรอก) ────────────────────────────────
const REQ_BRAND_MODELS = {
  "ResMed":  ["AirStart 10 APAP","AirSense 10 Elite","AirSense 10 AutoSet","AirSense 10 AutoSet For Her","AirSense 11 AutoSet"],
  "HingMed": ["CA-20","BA-25"],
  "Ventmed": ["DS-6","DF20A"],
};
const REQ_OTHER_COMPANIES = ["HN care (Yuwell / Fisher)","Med Tech (EAON Med)","HM (Sefam / Resmed)","EO life (Resmed)"];
const fmtReqDate = (v) => { if(!v) return "—"; const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m?`${m[3]}/${m[2]}/${Number(m[1])+543}`:v; };

function CpapRequestInfo({ a }) {
  if(!a.requestedBy && !a.psgAhi && !a.weight) return null;
  const pt = PAYMENT_TYPES.find(x=>x.key===a.paymentType);
  const bmi = (a.weight && a.height) ? (Number(a.weight)/Math.pow(Number(a.height)/100,2)).toFixed(1) : null;
  const items = [
    ["อายุ", a.age?`${a.age} ปี`:""], ["น้ำหนัก", a.weight?`${a.weight} กก.`:""], ["ส่วนสูง", a.height?`${a.height} ซม.`:""],
    ["BMI", bmi||""], ["รอบคอ", a.neck?`${a.neck} ซม.`:""], ["สิทธิ์", pt?pt.short:""], ["VN", a.vn||""], ["Line", a.lineId||""],
    ["PSG", a.psgType?`Type ${a.psgType}`:""], ["วันตรวจ PSG", a.psgDate?fmtReqDate(a.psgDate):""], ["AHI", a.psgAhi||""],
    ["นัดฟังผล PSG", a.psgResultDate?fmtReqDate(a.psgResultDate):""], ["นัดรับเครื่อง", a.pickupDate?fmtReqDate(a.pickupDate):""], ["เครื่องที่ขอ", a.trialModel?`${a.trialBrand||""} ${a.trialModel}`.trim():""], ["เริ่มทดลอง", a.trialStartDate?fmtReqDate(a.trialStartDate):""],
    ["นัดฟังผลหลังทดลอง", a.trialFollowDate?fmtReqDate(a.trialFollowDate):""],
    ...((a.otherCompanies||[]).map(o=>[`บ. อื่น: ${o.name}`, o.date?fmtReqDate(o.date):"ติดต่อแล้ว"])),
  ].filter(([,v])=>v);
  const tl = [ ...(a.trialOrder?[{o:Number(a.trialOrder),n:"3N"}]:[]), ...((a.otherCompanies||[]).filter(x=>x.order).map(x=>({o:Number(x.order),n:x.name.split(" (")[0]}))) ].sort((x,y)=>x.o-y.o);
  if(!items.length && !tl.length) return null;
  return (
    <div style={{ padding:"8px 14px", background:"#faf5ff", borderTop:"0.5px solid #ddd6fe", display:"flex", flexWrap:"wrap", gap:"4px 14px" }}>
      {tl.length>0 && (
        <div style={{ width:"100%", fontSize:13, color:"#5b21b6", fontWeight:700 }}>
          <span style={{ color:T.faint, fontWeight:400 }}>ลำดับทดลอง: </span>{tl.map(x=>`${x.o}. ${x.n}`).join("  →  ")}
        </div>
      )}
      {items.map(([k,v])=>(
        <span key={k} style={{ fontSize:13, color:"#5b21b6" }}><span style={{ color:T.faint }}>{k}: </span><b>{v}</b></span>
      ))}
    </div>
  );
}

function CpapRequestModal({ hosp, onSubmit, onClose }) {
  const today = new Date().toISOString().split("T")[0];
  const [f, setF] = useState({ date:today, hn:"", vn:"", name:"", nameEn:"", age:"", weight:"", height:"", neck:"", paymentType:"", phone:"", lineId:"",
    psgType:"", psgDate:"", psgAhi:"", psgResultDate:"", trialBrand:"ResMed", trialModel:"", trialOrder:"", otherCustomOrder:"", trialStartDate:"", trialFollowDate:"", otherCompanies:{}, otherCustom:"", otherCustomDate:"", note:"" });
  const [err, setErr] = useState("");
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const inp = { width:"100%", padding:"8px 10px", fontSize:14, border:"1px solid #e2e8f0", borderRadius:8, outline:"none", background:"white", fontFamily:FONT, boxSizing:"border-box" };
  const Lbl = ({t,req}) => <div style={{ fontSize:13, fontWeight:600, color:T.muted, marginBottom:4 }}>{t}{req && <span style={{ color:"#dc2626" }}> *</span>}</div>;
  const Sec = ({t}) => <div style={{ gridColumn:"1/-1", fontSize:14, fontWeight:800, color:"#5b21b6", marginTop:6, paddingBottom:4, borderBottom:"1px solid #ede9fe" }}>{t}</div>;
  const field = (k,lb,opts={}) => (
    <div style={opts.full?{gridColumn:"1/-1"}:{}}>
      <Lbl t={lb} req={opts.req}/>
      <input type={opts.type||"text"} inputMode={opts.mode} value={f[k]} placeholder={opts.ph||""} onChange={e=>set(k,e.target.value)} style={inp}/>
    </div>
  );
  const OrderSel = ({value,onChange,disabled}) => (
    <select value={value||""} disabled={disabled} onChange={e=>onChange(e.target.value)} title="ลำดับที่ทดลอง"
      style={{ ...inp, width:92, padding:"6px 6px", background:disabled?"#f1f5f9":"white" }}>
      <option value="">ลำดับ</option>
      {[1,2,3,4,5,6].map(n=><option key={n} value={String(n)}>ที่ {n}</option>)}
    </select>
  );
  const submit = () => {
    if(!f.name.trim()) { setErr("กรุณากรอกชื่อ-นามสกุลผู้ป่วย"); return; }
    if(!f.hn.trim()) { setErr("กรุณากรอก HN"); return; }
    const others = Object.entries(f.otherCompanies).filter(([,v])=>v&&v.on).map(([name,v])=>({ name, date:v.date||"", order:v.order||"" }));
    if(f.otherCustom.trim()) others.push({ name:f.otherCustom.trim(), date:f.otherCustomDate||"", order:f.otherCustomOrder||"" });
    const { otherCompanies:_oc, otherCustom:_cu, otherCustomDate:_cd, otherCustomOrder:_co, ...rest } = f;
    onSubmit({ ...rest, name:f.name.trim(), hn:f.hn.trim(), phone:f.phone.trim(), otherCompanies:others });
  };
  return (
    <ModalShell icon="ti-file-plus" title="ขอทดลองเครื่อง CPAP" subtitle={`Case Sleep Test นัดทดลอง CPAP · ${hosp?.name||""}`} onClose={onClose} maxWidth={640}
      footer={<><button onClick={onClose} style={modalGhostBtn}>ยกเลิก</button><button onClick={submit} style={modalPrimaryBtn}>ส่งคำขอทดลองเครื่อง</button></>}>
        <div style={{ flex:1, minHeight:0, overflowY:"auto", padding:"14px 20px 6px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, alignContent:"start" }}>
          <Sec t="ข้อมูลผู้ป่วย"/>
          {field("date","วันที่ขอ",{type:"date"})}
          {field("hn","HN",{req:true})}
          {field("vn","VN")}
          {field("phone","เบอร์โทร",{type:"tel",mode:"tel"})}
          {field("name","ชื่อ-นามสกุล (ภาษาไทย)",{full:true,req:true})}
          {field("nameEn","ชื่อ-นามสกุล (ภาษาอังกฤษ)",{full:true})}
          {field("age","อายุ (ปี)",{type:"number",mode:"numeric"})}
          {field("weight","น้ำหนัก (กก.)",{type:"number",mode:"decimal"})}
          {field("height","ส่วนสูง (ซม.)",{type:"number",mode:"numeric"})}
          {field("neck","รอบคอ (ซม.)",{type:"number",mode:"decimal"})}
          {field("lineId","ID Line")}
          <div style={{ gridColumn:"1/-1" }}>
            <Lbl t="สิทธิ์การรักษา"/>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6 }}>
              {PAYMENT_TYPES.map(pt=>{ const on=f.paymentType===pt.key; return (
                <div key={pt.key} onClick={()=>set("paymentType", on?"":pt.key)}
                  style={{ padding:"7px 10px", borderRadius:9, cursor:"pointer", border:on?`1.5px solid ${pt.color}`:"0.5px solid #e2e8f0", background:on?pt.bg:"white", fontSize:13, fontWeight:on?700:400, color:on?pt.color:T.muted }}>{pt.short}</div>
              ); })}
            </div>
          </div>
          <Sec t="แพทย์มีคำสั่งให้ตรวจการนอนหลับ (PSG)"/>
          <div>
            <Lbl t="ชนิด PSG"/>
            <div style={{ display:"flex", gap:6 }}>
              {[["I","PSG type I"],["III","PSG type III"]].map(([v,lb])=>{ const on=f.psgType===v; return (
                <div key={v} onClick={()=>set("psgType", on?"":v)}
                  style={{ flex:1, padding:"8px 6px", textAlign:"center", borderRadius:9, cursor:"pointer", fontSize:14, border:on?"1.5px solid #7c3aed":"0.5px solid #e2e8f0", background:on?"#ede9fe":"white", color:on?"#5b21b6":T.muted, fontWeight:on?700:400 }}>{lb}</div>
              ); })}
            </div>
          </div>
          {field("psgDate","วันที่ตรวจ PSG",{type:"date"})}
          {field("psgAhi","ผลตรวจ PSG = AHI",{type:"number",mode:"decimal",ph:"เช่น 38.6"})}
          {field("psgResultDate","นัดฟังผล PSG",{type:"date"})}
          <Sec t="ทดลองเครื่องกับ บริษัท สามเอ็น จำกัด"/>
          <div>
            <Lbl t="ยี่ห้อ"/>
            <select value={f.trialBrand} onChange={e=>setF(x=>({...x,trialBrand:e.target.value,trialModel:""}))} style={inp}>
              {Object.keys(REQ_BRAND_MODELS).map(b=><option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <Lbl t="รุ่นเครื่อง"/>
            <select value={f.trialModel} onChange={e=>set("trialModel",e.target.value)} style={inp}>
              <option value="">— เลือกรุ่น —</option>
              {(REQ_BRAND_MODELS[f.trialBrand]||[]).map(m=><option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div style={{ gridColumn:"1/-1" }}>
            <Lbl t="ลำดับที่ทดลองกับ 3N (เทียบกับบริษัทอื่น)"/>
            <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
              {[1,2,3,4,5,6].map(n=>{ const on=f.trialOrder===String(n); return (
                <div key={n} onClick={()=>set("trialOrder", on?"":String(n))}
                  style={{ width:42, padding:"7px 0", textAlign:"center", borderRadius:9, cursor:"pointer", fontSize:14, border:on?"1.5px solid #7c3aed":"0.5px solid #e2e8f0", background:on?"#ede9fe":"white", color:on?"#5b21b6":T.muted, fontWeight:on?800:400 }}>{n}</div>
              ); })}
              <span style={{ fontSize:13, color:T.faint }}>1 = ทดลองบริษัทแรก</span>
            </div>
          </div>
          {field("trialStartDate","วันที่เริ่มทดลอง",{type:"date"})}
          {field("trialFollowDate","นัดฟังผลหลังทดลอง",{type:"date"})}
          <Sec t="บริษัทอื่นที่ผู้ป่วยทดลอง / ติดต่อ (เพื่อดู Timeline)"/>
          <div style={{ gridColumn:"1/-1", display:"flex", flexDirection:"column", gap:6 }}>
            {REQ_OTHER_COMPANIES.map(nm=>{ const v=f.otherCompanies[nm]||{on:false,date:""}; return (
              <div key={nm} style={{ display:"flex", alignItems:"center", gap:8 }}>
                <label style={{ flex:1, display:"flex", alignItems:"center", gap:7, fontSize:14, color:v.on?"#5b21b6":T.muted, fontWeight:v.on?700:400, cursor:"pointer" }}>
                  <input type="checkbox" checked={!!v.on} onChange={e=>setF(x=>({...x,otherCompanies:{...x.otherCompanies,[nm]:{...v,on:e.target.checked}}}))}/>{nm}
                </label>
                <OrderSel value={v.order} disabled={!v.on} onChange={val=>setF(x=>({...x,otherCompanies:{...x.otherCompanies,[nm]:{...v,order:val}}}))} />
                <input type="date" disabled={!v.on} value={v.date||""} onChange={e=>setF(x=>({...x,otherCompanies:{...x.otherCompanies,[nm]:{...v,date:e.target.value}}}))}
                  style={{ ...inp, width:150, padding:"6px 8px", background:v.on?"white":"#f1f5f9" }}/>
              </div>
            ); })}
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <input value={f.otherCustom} onChange={e=>set("otherCustom",e.target.value)} placeholder="บริษัทอื่นๆ (พิมพ์ชื่อ)" style={{ ...inp, flex:1, padding:"6px 10px" }}/>
              <OrderSel value={f.otherCustomOrder} disabled={!f.otherCustom.trim()} onChange={val=>set("otherCustomOrder",val)} />
              <input type="date" disabled={!f.otherCustom.trim()} value={f.otherCustomDate} onChange={e=>set("otherCustomDate",e.target.value)}
                style={{ ...inp, width:150, padding:"6px 8px", background:f.otherCustom.trim()?"white":"#f1f5f9" }}/>
            </div>
          </div>
          {field("note","หมายเหตุ",{full:true})}
          {err && <div style={{ gridColumn:"1/-1", fontSize:14, color:"#dc2626", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"7px 10px" }}>{err}</div>}
          <div style={{ gridColumn:"1/-1", height:2 }}></div>
        </div>
    </ModalShell>
  );
}

function CpapStageStepper({ stage }) {
  const steps = [["waiting","รอทดลอง"],["trialing","กำลังทดลอง"],["waiting_buy","รอซื้อเครื่อง"],[stage==="bought_other"?"bought_other":"purchased",stage==="bought_other"?"ซื้อกับบริษัทอื่น":"ซื้อแล้ว"]];
  const cur = steps.findIndex(x=>x[0]===stage);
  const endCol = stage==="bought_other" ? "#c2410c" : "#059669";
  return (
    <div style={{ display:"flex", alignItems:"center", padding:"9px 14px", gap:4, background:"white", borderBottom:"0.5px solid #ede9fe" }}>
      {steps.map(([k,lb],i)=>{
        const done=i<cur, now=i===cur; const col = now ? (i===3?endCol:"#7c3aed") : done ? "#a78bfa" : "#cbd5e1";
        return (
          <Fragment key={k}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3, minWidth:0, flex:"0 0 auto" }}>
              <div style={{ width:20, height:20, borderRadius:"50%", background:now||done?col:"white", border:`2px solid ${col}`, color:"white", fontSize:12, fontWeight:800, display:"flex", alignItems:"center", justifyContent:"center" }}>{done?"✓":now?"●":""}</div>
              <div style={{ fontSize:11, fontWeight:now?800:500, color:now?col:"#94a3b8", whiteSpace:"nowrap" }}>{lb}</div>
            </div>
            {i<steps.length-1 && <div style={{ flex:1, height:2, background:i<cur?"#a78bfa":"#e2e8f0", marginBottom:12 }}></div>}
          </Fragment>
        );
      })}
    </div>
  );
}

function HospCpapView({ user, appointments, hospitals, setAppointments }) {
  const [q, setQ] = useState("");
  const [showReq, setShowReq] = useState(false);
  const [sentMsg, setSentMsg] = useState("");
  const [filter, setFilter] = useState("all"); // all|waiting|trialing|waiting_buy|purchased

  const today = new Date().toISOString().split("T")[0];
  const fmtDate = s => {
    if(!s) return "—";
    const d=new Date(s); const M=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
    return `${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()+543}`;
  };

  const getStage = a => {
    const dec = a.cpapDecision||"";
    if(["purchased_after_trial","purchase_direct"].includes(dec)) return "purchased";
    if(dec==="purchase_other") return "bought_other";
    if(dec==="trial_force") return "trialing";
    if(dec==="waiting_force") return "waiting";
    if(dec==="finished_trial") return "waiting_buy";
    const trials=a.cpapTrials||[];
    const withModel=trials.filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
    if(dec==="trial"||trials.length>0){
      const allRet=withModel.length>0&&withModel.every(t=>t.returnDate&&t.returnDate<=today);
      return allRet?"waiting_buy":"trialing";
    }
    return "waiting";
  };

  const STAGES = {
    waiting:    {label:"รอทดลอง",       color:"#d97706",bg:"#fef9c3",icon:"ti-clock"},
    trialing:   {label:"กำลังทดลอง",    color:"#7c3aed",bg:"#ede9fe",icon:"ti-device-heart-monitor"},
    waiting_buy:{label:"รอซื้อเครื่อง", color:"#1e40af",bg:"#dbeafe",icon:"ti-shopping-cart"},
    purchased:  {label:"ซื้อแล้ว",      color:"#059669",bg:"#d1fae5",icon:"ti-check-circle"},
    bought_other:{label:"ซื้อกับบริษัทอื่น",color:"#c2410c",bg:"#ffedd5",icon:"ti-building-store"},
  };

  const pool = appointments.filter(a=>
    a.status!=="cancelled" && a.hospId===user.hospId &&
    (a.apptType==="cpap_trial"||(a.apptType==="sleep_test"&&a.journeyStatus==="consulted"))
  );
  const trimQ = q.trim().toLowerCase();
  const list = pool
    .filter(a=>filter==="all"||getStage(a)===filter)
    .filter(a=>!trimQ||a.name?.toLowerCase().includes(trimQ)||a.hn?.toLowerCase().includes(trimQ))
    .sort((a,b)=>(b.date||"").localeCompare(a.date||""));

  const counts = { waiting:0,trialing:0,waiting_buy:0,purchased:0,bought_other:0 };
  pool.forEach(a=>{ const s=getStage(a); counts[s]=(counts[s]||0)+1; });

  const openPdf = url => openPdfUrl(url);

  return (
    <div style={{display:"flex",flexDirection:"column",flex:1,minHeight:0,fontFamily:FONT}}>
      {/* Header */}
      <div style={{padding:"12px 16px",borderBottom:`1px solid ${T.line}`,background:T.card,flexShrink:0}}>
        <div style={{fontSize:14,fontWeight:800,color:"#5b21b6",marginBottom:10,display:"flex",alignItems:"center",gap:7}}>
          <i className="ti ti-device-heart-monitor" style={{fontSize:16}}></i>
          สถานะ CPAP ผู้ป่วย
          <span style={{fontSize:13,fontWeight:400,color:T.muted,marginLeft:2}}>{pool.length} ราย</span>
          {setAppointments && (
            <button onClick={()=>setShowReq(true)}
              style={{marginLeft:"auto",padding:"7px 14px",fontSize:14,fontWeight:700,borderRadius:10,background:"#7c3aed",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6}}>
              <i className="ti ti-plus" style={{fontSize:14}}></i>ขอทดลองเครื่อง CPAP
            </button>
          )}
        </div>
        {sentMsg && <div style={{marginBottom:8,padding:"8px 12px",background:"#f0fdf4",border:"1px solid #86efac",borderRadius:9,fontSize:14,color:"#166534",fontWeight:600}}>{sentMsg}</div>}
        {showReq && <CpapRequestModal hosp={hospitals.find(h=>h.id===user.hospId)} onClose={()=>setShowReq(false)}
          onSubmit={req=>{
            setAppointments(p=>[...p,{
              id:"creq"+Date.now(), ...req, hospId:user.hospId, status:"active", apptType:"cpap_trial", journeyStatus:"scheduled",
              requestedBy:"hospital", requestedAt:new Date().toISOString(), cancelReason:"", cancelledAt:null,
            }]);
            setShowReq(false); setSentMsg(`ส่งคำขอทดลองเครื่องของ ${req.name} แล้ว — ทีม 3N จะติดต่อกลับ`); setTimeout(()=>setSentMsg(""),6000);
          }} />}
        {/* Filter chips */}
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
          {[["all","ทั้งหมด",pool.length,"#64748b","#f1f5f9"],
            ["waiting","รอทดลอง",counts.waiting,"#d97706","#fef9c3"],
            ["trialing","กำลังทดลอง",counts.trialing,"#7c3aed","#ede9fe"],
            ["waiting_buy","รอซื้อเครื่อง",counts.waiting_buy,"#1e40af","#dbeafe"],
            ["purchased","ซื้อแล้ว",counts.purchased,"#059669","#d1fae5"],
          ].map(([key,lb,cnt,col,bg])=>(
            <button key={key} onClick={()=>setFilter(key)}
              style={{padding:"5px 12px",fontSize:13,fontWeight:filter===key?700:400,borderRadius:16,border:`1.5px solid ${filter===key?col:"#e2e8f0"}`,background:filter===key?bg:"white",color:filter===key?col:T.muted,cursor:"pointer",display:"flex",alignItems:"center",gap:4,fontFamily:FONT}}>
              {lb}<span style={{fontSize:12,background:filter===key?col:"#e2e8f0",color:filter===key?"white":"#64748b",borderRadius:8,padding:"0 6px",fontWeight:700}}>{cnt}</span>
            </button>
          ))}
        </div>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาชื่อ / HN..."
          style={{width:"100%",padding:"8px 12px",fontSize:14,border:`1px solid ${T.line}`,borderRadius:9,outline:"none",background:T.surf,color:T.ink,boxSizing:"border-box"}}/>
      </div>

      {/* Patient list */}
      <div style={{flex:1,overflowY:"auto",minHeight:0,padding:"12px 14px",display:"flex",flexDirection:"column",gap:10}}>
        {list.length===0 && (
          <div style={{textAlign:"center",padding:"50px 20px",color:T.faint}}>
            <i className="ti ti-device-heart-monitor" style={{fontSize:36,color:"#ddd6fe"}}></i>
            <div style={{marginTop:10,fontSize:14,fontWeight:600,color:T.muted}}>ไม่พบผู้ป่วย</div>
          </div>
        )}
        {list.map(a=>{
          const stage = getStage(a);
          const sc    = STAGES[stage]||STAGES.waiting;
          const trials = (a.cpapTrials||[]).filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
          const purch  = a.cpapPurchase||{};
          const c      = hc(a.hospId, hospitals);

          return (
            <div key={a.id} style={{background:"white",borderRadius:14,border:`1.5px solid ${sc.color}30`,overflow:"hidden"}}>
              {/* Patient row */}
              <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:sc.bg+"60",borderBottom:`0.5px solid ${sc.color}20`}}>
                <div style={{width:38,height:38,borderRadius:10,background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:800,color:c.text,flexShrink:0}}>
                  {(a.name||"?")[0]}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:700,color:"#0f172a"}}>{a.name}</div>
                  <div style={{fontSize:13,color:T.faint}}>HN {a.hn}
                    {a.phone&&<> · <a href={`tel:${a.phone}`} style={{color:"#059669",textDecoration:"none"}}>{a.phone}</a></>}
                  </div>
                </div>
                {/* Stage badge */}
                <div style={{display:"flex",alignItems:"center",gap:5,padding:"5px 12px",borderRadius:20,background:sc.bg,border:`1px solid ${sc.color}50`,flexShrink:0}}>
                  <i className={`ti ${sc.icon}`} style={{fontSize:13,color:sc.color}}></i>
                  <span style={{fontSize:13,fontWeight:700,color:sc.color}}>{sc.label}</span>
                </div>
              </div>

              <CpapStageStepper stage={stage} />
              <CpapRequestInfo a={a} />
              {/* Trial details — compact */}
              {(trials.length>0||purch.model) && (
                <div style={{padding:"10px 14px",display:"flex",flexDirection:"column",gap:8}}>
                  {trials.map((tr,i)=>(
                    <div key={i} style={{padding:"9px 12px",background:"#fafaff",borderRadius:10,border:"0.5px solid #ddd6fe"}}>
                      <TrialStatusBanner tr={tr} />
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
                        <div>
                          <div style={{fontSize:13,color:"#7c3aed",fontWeight:700,marginBottom:2}}>รุ่นที่ {i+1}: {tr.model}</div>
                          <div style={{fontSize:12,color:T.faint,display:"flex",gap:10}}>
                            {tr.trialDate&&<span>เริ่ม {fmtDate(tr.trialDate)}</span>}
                            {tr.returnDate&&<span>คืน {fmtDate(tr.returnDate)}</span>}
                            {tr.note&&<span>• {tr.note}</span>}
                          </div>
                          {tr.maskModel&&<div style={{fontSize:12,color:T.faint,marginTop:1}}>Mask: {tr.maskModel==="อื่นๆ (พิมพ์เอง)"?(tr.maskOther||"—"):tr.maskModel}{tr.maskSize?` (${tr.maskSize})`:""}</div>}
                        </div>
                        {/* Print PDF per trial — ย้ายไปอยู่ใน TrialResultFiles */}
                        {false && (
                          <button onClick={()=>openPdf(tr.pdfDataUrl)}
                            style={{padding:"6px 13px",fontSize:13,fontWeight:700,borderRadius:8,background:"#dc2626",color:"white",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
                            <i className="ti ti-printer" style={{fontSize:14}}></i>Print
                          </button>
                        )}
                      </div>
                      <TrialResultFiles tr={tr} />
                    </div>
                  ))}
                  {/* Purchased info */}
                  {purch.model && (
                    <div style={{padding:"9px 12px",background:"#f0fdf4",borderRadius:10,border:"1px solid #86efac",display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
                      <div>
                        <div style={{fontSize:13,fontWeight:700,color:"#059669"}}>✓ ซื้อแล้ว: {purch.model}</div>
                        <div style={{fontSize:12,color:"#166534",marginTop:2}}>
                          {purch.serialNo&&<span>S/N {purch.serialNo}</span>}
                          {purch.purchaseDate&&<span> · {fmtDate(purch.purchaseDate)}</span>}
                          {purch.price>0&&<span> · {purch.price.toLocaleString()} ฿</span>}
                        </div>
                      </div>
                      {purch.trialPdfDataUrl && (
                        <button onClick={()=>openPdf(purch.trialPdfDataUrl)}
                          style={{padding:"6px 13px",fontSize:13,fontWeight:700,borderRadius:8,background:"#dc2626",color:"white",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:4,flexShrink:0}}>
                          <i className="ti ti-printer" style={{fontSize:14}}></i>Print PDF
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
              {/* No data yet */}
              {trials.length===0 && !purch.model && (
                <div style={{padding:"9px 14px",fontSize:13,color:T.faint,display:"flex",alignItems:"center",gap:6}}>
                  <i className="ti ti-clock" style={{fontSize:14}}></i>รอ Sales บันทึกข้อมูลการทดลอง
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SalesPatientView({ user, appointments, hospitals, setAppointments, salesList=[], isCpapOnlyHosp=false }) {
  // ── Hooks MUST come first (before any conditional returns) ──
  const isAdmin   = user.role==="admin";
  const canEdit   = isAdmin || user.role==="sales";
  const [tab, setTab]         = useState("summary");
  const [selHosp, setSelHosp] = useState(isCpapOnlyHosp?user.hospId:"all");
  const [q, setQ]             = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name:"", hn:"", phone:"", hospId:isCpapOnlyHosp?user.hospId:"", paymentType:"" });

  const cpapOnlyHosps = hospitals.filter(h=>h.cpapOnly);

  // CPAP-only hospital → dedicated read-only view (after all hooks)
  if(isCpapOnlyHosp) return <HospCpapView user={user} appointments={appointments} hospitals={hospitals} setAppointments={setAppointments}/>;

  const addPatient = () => {
    if(!addForm.name.trim()||!addForm.hospId) return;
    setAppointments(p=>[...p,{
      id:"csale"+Date.now(), hn:addForm.hn.trim(), name:addForm.name.trim(),
      phone:addForm.phone.trim(), hospId:addForm.hospId,
      date:new Date().toISOString().split("T")[0],
      note:"", status:"active", apptType:"cpap_trial", journeyStatus:"scheduled",
      paymentType:addForm.paymentType||"", cancelReason:"", cancelledAt:null,
    }]);
    setAddForm({ name:"", hn:"", phone:"", hospId:"", paymentType:"" });
    setShowAdd(false);
    setTab("waiting");
  };

  const today = new Date().toISOString().split("T")[0];
  const fmtDate = s => {
    if(!s) return "—";
    const d=new Date(s);
    if(isNaN(d.getTime())) return s;
    const dd=String(d.getDate()).padStart(2,"0");
    const mm=String(d.getMonth()+1).padStart(2,"0");
    return `${dd}/${mm}/${d.getFullYear()+543}`;
  };

  const getStatus = a => {
    if(["purchased_after_trial","purchase_direct"].includes(a.cpapDecision)) return "purchased";
    if(a.cpapDecision==="purchase_other") return "bought_other";
    if(a.cpapDecision==="trial_force") return "trialing";
    if(a.cpapDecision==="waiting_force") return "waiting";
    const allTrials       = a.cpapTrials||[];
    const trialsWithModel = allTrials.filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
    // finished_trial = คืนเครื่องแล้ว → รอซื้อ
    if(a.cpapDecision==="finished_trial") return "waiting_buy";
    // cpapDecision="trial" OR มี trial record = กำลังทดลอง
    if(a.cpapDecision==="trial" || allTrials.length>0) {
      const allReturned = trialsWithModel.length>0 && trialsWithModel.every(t=>t.returnDate&&t.returnDate<=today);
      return allReturned ? "waiting_buy" : "trialing";
    }
    return "waiting";
  };

  // CPAP-only รพ. เห็นเฉพาะผู้ป่วยของ รพ. ตัวเอง
  // ป้องกัน duplicate: ถ้ามี cpap_trial อยู่แล้ว ไม่แสดง sleep_test ซ้อน
  const hnWithCpapTrial = new Set(
    appointments
      .filter(a=>a.status!=="cancelled" && a.apptType==="cpap_trial")
      .map(a=>a.hn)
  );
  const pool = appointments.filter(a=>
    a.status!=="cancelled" &&
    (
      a.apptType==="cpap_trial" ||
      (a.apptType==="sleep_test" && a.journeyStatus==="consulted" && !hnWithCpapTrial.has(a.hn))
    ) &&
    (selHosp==="all"||a.hospId===selHosp)
  );
  const trimQ = q.trim().toLowerCase();
  const byStatus = st => pool.filter(a=>getStatus(a)===st).filter(a=>!trimQ||a.name?.toLowerCase().includes(trimQ)||a.hn?.toLowerCase().includes(trimQ));

  // Update helpers — disabled for hospital role (read-only)
  const upd      = (id,obj)     => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,...obj}:a));
  // เลือกสถานะการซื้อ — จำสถานะก่อนหน้าไว้เพื่อย้อนกลับ
  const decide   = (id,dec)     => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,cpapDecision:dec,cpapDecisionPrev:(a.cpapDecision&&a.cpapDecision!==dec)?a.cpapDecision:(a.cpapDecisionPrev||"")}:a));
  const undoDecision = (id)     => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,cpapDecision:a.cpapDecisionPrev||"finished_trial",cpapDecisionPrev:""}:a));
  const backToTrialing = (id)   => canEdit&&setAppointments(p=>p.map(a=>{ if(a.id!==id) return a;
    const isEmpty=x=>!(x.model&&x.model!=="(รอกรอกรุ่น)")&&!x.serialNo&&!x.dn&&!x.note&&!x.maskModel&&!x.pdfDataUrl;
    let t=(a.cpapTrials||[]).filter((x,i)=>i===0||!isEmpty(x));
    const li=t.length-1;
    if(li>=0 && t[li].returnDate && t[li].returnDate<=new Date().toISOString().split("T")[0]) t[li]={...t[li],returnDate:""};
    return {...a,cpapDecision:"trial_force",cpapDecisionPrev:"",cpapTrials:t};
  }));
  const backToWaiting = (id)    => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,cpapDecision:"waiting_force",cpapDecisionPrev:""}:a));
  const cancelTrial   = (id,reason) => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,status:"cancelled",cancelReason:reason||"ยกเลิกการทดลอง",cancelledAt:new Date().toISOString(),cancelledBy:"sales"}:a));
  const setOtherBuy  = (id,obj) => canEdit&&setAppointments(p=>p.map(a=>a.id===id?{...a,cpapOtherBuy:obj}:a));
  const updTr    = (id,ti,f,v)  => canEdit&&setAppointments(p=>p.map(a=>{if(a.id!==id)return a;const t=(a.cpapTrials||[]).map((x,i)=>i===ti?{...x,[f]:v}:x);return{...a,cpapTrials:t};}));
  // อัปเดตหลาย field พร้อมกัน (ป้องกัน race condition)
  const updTrObj = (id,ti,obj)  => setAppointments(p=>p.map(a=>{if(a.id!==id)return a;const t=(a.cpapTrials||[]).map((x,i)=>i===ti?{...x,...obj}:x);return{...a,cpapTrials:t};}));
  // เพิ่ม trial slot ใหม่ (ใช้ functional update ป้องกัน stale state)
  const addTrialSlot = id => setAppointments(p=>p.map(a=>{ if(a.id!==id)return a; const t=[...(a.cpapTrials||[]),{id:"tr"+Date.now(),model:"",trialDate:today,returnDate:"",serialNo:"",dn:"",maskModel:"",maskOther:"",maskSize:"",note:"",pdfDataUrl:"",pdfFileName:""}]; return {...a,cpapTrials:t}; }));
  const updPu = (id,f,v)  => setAppointments(p=>p.map(a=>a.id===id?{...a,cpapPurchase:{...(a.cpapPurchase||{}),[f]:v}}:a));

  // Status actions
  const startTrial = id => {
    setAppointments(p=>p.map(a=>{
      if(a.id!==id) return a;
      const existing = a.cpapTrials||[];
      // เริ่มที่ 1 รุ่น — เพิ่มรุ่นเองด้วยปุ่ม "+ เพิ่มรุ่นเครื่อง"
      const slots = [...existing];
      const pre = a.trialModel ? (CPAP_MODELS.find(m=>m.toLowerCase().replace(/\s+/g,"").includes(String(a.trialModel).toLowerCase().replace(/\s+/g,""))) || "") : "";
      while(slots.length < 1) {
        slots.push({id:"tr"+Date.now()+"_"+slots.length,model:pre,trialDate:a.pickupDate||today,returnDate:"",serialNo:"",dn:"",maskModel:"",maskOther:"",maskSize:"",note:"",pdfDataUrl:"",pdfFileName:""});
      }
      return {...a,cpapTrials:slots,cpapDecision:"trial"};
    }));
    setTab("trialing");
  };
  const finishTrial = id => {
    setAppointments(p=>p.map(a=>{
      if(a.id!==id) return a;
      // ถ้ายังไม่มีรุ่น ให้ใส่ returnDate วันนี้ไว้ก่อน แล้ว Sales ค่อยกลับมากรอก model
      const arr=(a.cpapTrials||[]);
      let target=-1; arr.forEach((x,i)=>{ if(x.model||x.serialNo||x.dn||x.note) target=i; });
      if(target<0) target=0;
      const t=arr.map((x,i)=> i===target ? {...x,returnDate:x.returnDate||today,model:x.model||"(รอกรอกรุ่น)"} : x);
      return {...a,cpapTrials:t,cpapDecision:"finished_trial"};
    }));
    setTab("waiting_buy");
  };

  const STATUS_CFG = {
    waiting:    {label:"รอทดลอง",       color:"#d97706",bg:"#fef9c3",icon:"ti-clock"},
    trialing:   {label:"กำลังทดลอง",    color:"#7c3aed",bg:"#ede9fe",icon:"ti-device-heart-monitor"},
    waiting_buy:{label:"รอซื้อเครื่อง", color:"#1e40af",bg:"#dbeafe",icon:"ti-shopping-cart"},
    purchased:  {label:"ซื้อแล้ว",      color:"#059669",bg:"#d1fae5",icon:"ti-check-circle"},
    bought_other:{label:"ซื้อกับบริษัทอื่น",color:"#c2410c",bg:"#ffedd5",icon:"ti-building-store"},
  };
  const BILLING=[
    {key:"pending",label:"ยังไม่วางบิล",color:"#d97706",bg:"#fef9c3"},
    {key:"billed", label:"วางบิลแล้ว",  color:"#1e40af",bg:"#dbeafe"},
    {key:"paid",   label:"รับเงินแล้ว", color:"#059669",bg:"#d1fae5"},
  ];
  const IS={width:"100%",padding:"7px 10px",fontSize:14,border:"1px solid #e2e8f0",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box",fontFamily:"inherit"};

  // Mask input helper — "อื่นๆ" shows text input
  const MaskInput = ({value,customVal,onModel,onCustom,onSize,sizeVal,small}) => {
    const isOther = value==="อื่นๆ (พิมพ์เอง)";
    return (
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <div style={{flex:2,minWidth:140}}>
          <select value={value||""} onChange={e=>onModel(e.target.value)} style={{...IS,border:"1px solid #ddd6fe"}}>
            <option value="">— เลือก Mask —</option>
            {MASK_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        {isOther && (
          <input value={customVal||""} onChange={e=>onCustom(e.target.value)} placeholder="ระบุรุ่น Mask..."
            style={{...IS,flex:2,minWidth:100,border:"1px solid #ddd6fe"}}/>
        )}
        {onSize && (
          <select value={sizeVal||""} onChange={e=>onSize(e.target.value)} style={{...IS,minWidth:70,flex:1,border:"1px solid #ddd6fe"}}>
            <option value="">ขนาด</option>
            {MASK_SIZES.map(s=><option key={s} value={s}>{s}</option>)}
          </select>
        )}
      </div>
    );
  };

  // Export functions
  const doExport = () => {
    const STAT_LB = { waiting:"รอทดลอง", trialing:"กำลังทดลอง", waiting_buy:"รอซื้อเครื่อง", purchased:"ซื้อแล้ว", bought_other:"ซื้อกับบริษัทอื่น" };
    const DEC_LB  = { purchased_after_trial:"ซื้อหลังทดลอง", purchase_direct:"ซื้อโดยไม่ทดลอง", purchase_other:"ซื้อกับบริษัทอื่น", finished_trial:"ทดลองเสร็จ", trial:"กำลังทดลอง", trial_force:"กำลังทดลอง", waiting_force:"รอทดลอง" };
    const statuses = tab==="summary" ? ["waiting","trialing","waiting_buy","purchased","bought_other"] : [tab];
    const list = statuses.flatMap(st=>byStatus(st).map(a=>({a,st})));
    const hdr = [
      "สถานะ","ชื่อ-นามสกุล","ชื่อ (อังกฤษ)","HN","VN","เบอร์โทร","ID Line","โรงพยาบาล","สิทธิ์การรักษา",
      "อายุ","น้ำหนัก (กก.)","ส่วนสูง (ซม.)","BMI","รอบคอ (ซม.)",
      "ชนิด PSG","วันตรวจ PSG","AHI","นัดฟังผล PSG","STOP-Bang","ESS",
      "วันที่ขอทดลอง","ยี่ห้อที่ขอ","รุ่นที่ขอ","ลำดับทดลองกับ 3N","บริษัทอื่นที่ทดลอง (ลำดับ/วันที่)","นัดรับเครื่อง","นัดฟังผลหลังทดลอง",
      "เครื่องที่","รุ่นที่ทดลอง","S/N ทดลอง","DN ทดลอง","Mask ทดลอง","ขนาด Mask","วันเริ่มทดลอง","กำหนดคืนเครื่อง","ขยายเวลา (ครั้ง)","ประวัติการขยาย","แรงดัน/หมายเหตุ","ข้อความถึง รพ.","ไฟล์ผลทดลองที่แนบ",
      "ผลการตัดสินใจ","รุ่นที่ซื้อ","S/N ขาย","DN ขาย","ราคาขาย (บาท)","คอมมิชชัน (%)","ค่าคอม (บาท)","Mask ที่ซื้อ","วันที่ขาย","Sales ผู้รับผิดชอบ","สถานะบิล","หมายเหตุการขาย",
      "ซื้อกับบริษัทอื่น (ชื่อบริษัท)","ซื้อกับบริษัทอื่น (หมายเหตุ)","หมายเหตุนัดหมาย"
    ];
    const rows = list.flatMap(({a,st})=>{
      const h = hospitals.find(x=>x.id===a.hospId);
      const pt = PAYMENT_TYPES.find(x=>x.key===a.paymentType);
      const p  = a.cpapPurchase||{};
      const b  = BILLING.find(x=>x.key===(p.billingStatus||"pending"));
      const bmi = (a.weight&&a.height) ? (Number(a.weight)/Math.pow(Number(a.height)/100,2)).toFixed(1) : "";
      const com = Math.round((p.price||0)*(p.commissionRate??2)/100);
      const isBuy = st==="purchased";
      const others = (a.otherCompanies||[]).map(o=>`${o.order?o.order+". ":""}${o.name}${o.date?" ("+fmtDate(o.date)+")":""}`).join(" | ");
      const base = [
        STAT_LB[st]||st, a.name||"", a.nameEn||"", a.hn||"", a.vn||"", a.phone||"", a.lineId||"", h?.name||"", pt?.label||"",
        a.age||"", a.weight||"", a.height||"", bmi, a.neck||"",
        a.psgType?`Type ${a.psgType}`:"", a.psgDate?fmtDate(a.psgDate):"", a.psgAhi||"", a.psgResultDate?fmtDate(a.psgResultDate):"", a.stopBang??"", a.ess==="NA"?"N/A":(a.ess??""),
        (a.requestedAt||a.date)?fmtDate(a.requestedAt||a.date):"", a.trialBrand||"", a.trialModel||"", a.trialOrder||"", others, a.pickupDate?fmtDate(a.pickupDate):"", a.trialFollowDate?fmtDate(a.trialFollowDate):"",
      ];
      const buy = [
        DEC_LB[a.cpapDecision]||"", isBuy?(p.model||""):"", isBuy?(p.serialNo||""):"", isBuy?(p.dn||""):"", isBuy?(p.price||""):"", isBuy?(p.commissionRate??2):"", isBuy?com:"", isBuy?(p.maskModel||""):"", isBuy?(p.purchaseDate?fmtDate(p.purchaseDate):""):"", isBuy?(p.salesPerson||""):"", isBuy?(b?.label||""):"", isBuy?(p.note||""):"",
        a.cpapOtherBuy?.company||"", a.cpapOtherBuy?.note||"", a.note||"",
      ];
      const trials = (a.cpapTrials||[]).filter(t=>t.model||t.trialDate||t.serialNo);
      const trRows = trials.length ? trials : [null];
      return trRows.map((tr,i)=>{
        const t = tr ? [
          i+1, tr.model&&tr.model!=="(รอกรอกรุ่น)"?tr.model:"", tr.serialNo||"", tr.dn||"",
          tr.maskModel==="อื่นๆ (พิมพ์เอง)"?(tr.maskOther||""):(tr.maskModel||""), tr.maskSize||"",
          tr.trialDate?fmtDate(tr.trialDate):"", tr.returnDate?fmtDate(tr.returnDate):"",
          (tr.extensions||[]).length||"", (tr.extensions||[]).map(x=>`${fmtDate(x.from)}→${fmtDate(x.to)}${x.note?" ("+x.note+")":""}`).join(" | "),
          tr.note||"", tr.hospMsg||"", [ ...(tr.pdfDataUrl?[tr.pdfFileName||"ผลทดลอง.pdf"]:[]), ...(tr.resultFiles||[]).map(f=>f.name) ].join(" | "),
        ] : ["","","","","","","","","","","","",""];
        return [...base, ...t, ...buy];
      });
    });
    exportCpapExcel([hdr,...rows], tab==="summary"?"CPAP_ข้อมูลทั้งหมด":`CPAP_${STAT_LB[tab]||tab}`);
  };

  const TabBtn = ({id,label,cnt,col,bg}) => (
    <button onClick={()=>setTab(id)}
      style={{padding:"7px 14px",fontSize:14,fontWeight:tab===id?700:400,borderRadius:20,border:`1.5px solid ${tab===id?col:"#e2e8f0"}`,background:tab===id?bg:"white",color:tab===id?col:T.muted,cursor:"pointer",display:"flex",alignItems:"center",gap:5,fontFamily:FONT}}>
      {label}
      {cnt!==undefined&&<span style={{fontSize:13,background:tab===id?col:"#e2e8f0",color:tab===id?"white":"#64748b",borderRadius:10,padding:"1px 7px",fontWeight:700}}>{cnt}</span>}
    </button>
  );

  return (
    <div style={{display:"flex",flexDirection:"column",flex:1,minHeight:0,fontFamily:FONT}}>
      {/* Header */}
      <div style={{padding:"12px 18px",borderBottom:`1px solid ${T.line}`,background:T.card,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
          <i className="ti ti-device-heart-monitor" style={{fontSize:17,color:"#7c3aed"}}></i>
          <span style={{fontSize:15,fontWeight:800,color:T.navy}}>CPAP Sales</span>
          <span style={{fontSize:14,color:T.muted}}>{pool.length} รายการ</span>
          <CpapCriteriaBtn style={{marginLeft:8}} />
          <div style={{marginLeft:"auto",display:"flex",gap:8}}>
            {/* Add patient — Sales, Admin, CPAP-only hospital can add */}
            {(isAdmin || user.role==="sales" || isCpapOnlyHosp) && (
              <button onClick={()=>setShowAdd(s=>!s)}
                style={{padding:"7px 13px",fontSize:14,fontWeight:700,borderRadius:9,background:showAdd?"#7c3aed":T.surf,color:showAdd?"white":"#7c3aed",border:`1.5px solid ${showAdd?"#7c3aed":"#a78bfa"}`,cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5}}>
                <i className="ti ti-user-plus" style={{fontSize:14}}></i>เพิ่มผู้ป่วย
              </button>
            )}
            <select value={selHosp} onChange={e=>setSelHosp(e.target.value)}
              style={{...IS,width:"auto",minWidth:130,border:`1px solid ${T.line}`}}>
              <option value="all">ทุก รพ.</option>
              {hospitals.map(h=><option key={h.id} value={h.id}>{h.cpapOnly?"[CPAP] ":""}{h.name}</option>)}
            </select>
            <button onClick={doExport}
              style={{padding:"7px 13px",fontSize:14,fontWeight:700,borderRadius:9,background:"#059669",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5}}>
              <i className="ti ti-file-spreadsheet" style={{fontSize:14}}></i>Export Excel
            </button>
          </div>
        </div>
        {/* Add patient form */}
        {showAdd && (
          <div style={{padding:"12px 16px",background:"#fafaff",borderRadius:12,border:"1px solid #ddd6fe",marginBottom:4}}>
            <div style={{fontSize:14,fontWeight:700,color:"#7c3aed",marginBottom:10}}>เพิ่มรายชื่อผู้ป่วย CPAP</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:8}}>
              <div>
                <div style={{fontSize:12,color:T.muted,marginBottom:3}}>ชื่อ-นามสกุล *</div>
                <input value={addForm.name} onChange={e=>setAddForm(f=>({...f,name:e.target.value}))} placeholder="น.ส.ดวงดี ดวงใจ" style={{...IS,border:"1px solid #ddd6fe"}}/>
              </div>
              <div>
                <div style={{fontSize:12,color:T.muted,marginBottom:3}}>HN</div>
                <input value={addForm.hn} onChange={e=>setAddForm(f=>({...f,hn:e.target.value}))} placeholder="12345678" style={{...IS,border:"1px solid #ddd6fe"}}/>
              </div>
              <div>
                <div style={{fontSize:12,color:T.muted,marginBottom:3}}>เบอร์โทร</div>
                <input value={addForm.phone} onChange={e=>setAddForm(f=>({...f,phone:e.target.value}))} placeholder="081XXXXXXX" style={{...IS,border:"1px solid #ddd6fe"}}/>
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
              <div>
                <div style={{fontSize:12,color:T.muted,marginBottom:3}}>โรงพยาบาล *</div>
                <select value={addForm.hospId} onChange={e=>setAddForm(f=>({...f,hospId:e.target.value}))} style={{...IS,border:"1px solid #ddd6fe"}}>
                  <option value="">— เลือก รพ. —</option>
                  {hospitals.map(h=><option key={h.id} value={h.id}>{h.cpapOnly?"[CPAP] ":""}{h.name}</option>)}
                </select>
              </div>
              <div>
                <div style={{fontSize:12,color:T.muted,marginBottom:3}}>สิทธิ์การรักษา</div>
                <select value={addForm.paymentType} onChange={e=>setAddForm(f=>({...f,paymentType:e.target.value}))} style={{...IS,border:"1px solid #ddd6fe"}}>
                  <option value="">— เลือกสิทธิ์ —</option>
                  {PAYMENT_TYPES.map(p=><option key={p.key} value={p.key}>{p.label}</option>)}
                </select>
              </div>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={addPatient} disabled={!addForm.name.trim()||!addForm.hospId}
                style={{padding:"9px 18px",fontSize:14,fontWeight:700,borderRadius:9,background:addForm.name.trim()&&addForm.hospId?"#7c3aed":"#e2e8f0",color:addForm.name.trim()&&addForm.hospId?"white":"#94a3b8",border:"none",cursor:addForm.name.trim()&&addForm.hospId?"pointer":"not-allowed",fontFamily:FONT}}>
                <i className="ti ti-plus" style={{marginRight:5,fontSize:14}}></i>เพิ่มผู้ป่วย
              </button>
              <button onClick={()=>setShowAdd(false)} style={{padding:"9px 14px",fontSize:14,borderRadius:9,border:`1px solid ${T.line}`,background:"white",color:T.muted,cursor:"pointer",fontFamily:FONT}}>ยกเลิก</button>
            </div>
          </div>
        )}
        {/* Tabs */}
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <TabBtn id="summary"    label="สรุปภาพรวม"    col="#64748b" bg="#f1f5f9"/>
          <TabBtn id="waiting"    label="รอทดลอง"       cnt={byStatus("waiting").length}    col="#d97706" bg="#fef9c3"/>
          <TabBtn id="trialing"   label="กำลังทดลอง"   cnt={byStatus("trialing").length}   col="#7c3aed" bg="#ede9fe"/>
          <TabBtn id="waiting_buy"label="รอซื้อเครื่อง" cnt={byStatus("waiting_buy").length} col="#1e40af" bg="#dbeafe"/>
          <TabBtn id="purchased"  label="ซื้อแล้ว"      cnt={byStatus("purchased").length}  col="#059669" bg="#d1fae5"/>
          <TabBtn id="bought_other" label="ซื้อกับบริษัทอื่น" cnt={byStatus("bought_other").length} col="#c2410c" bg="#ffedd5"/>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",minHeight:0,padding:"14px 16px",display:"flex",flexDirection:"column",gap:10}}>

        {/* ── SUMMARY TAB ── */}
        {tab==="summary" && (
          <>
          {/* Stat cards */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:4}}>
            {[
              ["waiting","รอทดลอง",byStatus("waiting").length,"#d97706","#fef9c3","ti-clock"],
              ["trialing","กำลังทดลอง",byStatus("trialing").length,"#7c3aed","#ede9fe","ti-device-heart-monitor"],
              ["waiting_buy","รอซื้อเครื่อง",byStatus("waiting_buy").length,"#1e40af","#dbeafe","ti-shopping-cart"],
              ["purchased","ซื้อแล้ว",byStatus("purchased").length,"#059669","#d1fae5","ti-check-circle"],
            ].map(([key,lb,cnt,col,bg,ic])=>(
              <div key={key} onClick={()=>setTab(key)} style={{padding:"18px 16px",background:bg,borderRadius:16,border:`1.5px solid ${col}30`,cursor:"pointer",transition:"transform .12s"}}
                onMouseEnter={e=>e.currentTarget.style.transform="scale(1.02)"}
                onMouseLeave={e=>e.currentTarget.style.transform="scale(1)"}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <i className={`ti ${ic}`} style={{fontSize:18,color:col}}></i>
                  <span style={{fontSize:14,color:col,fontWeight:500}}>{lb}</span>
                </div>
                <div style={{fontSize:36,fontWeight:800,color:col,lineHeight:1}}>{cnt}</div>
                <div style={{fontSize:13,color:col,opacity:.7,marginTop:5}}>ราย → กดดูรายชื่อ</div>
              </div>
            ))}
          </div>
          {/* Total not purchased */}
          <div style={{padding:"14px 18px",background:"#fff7ed",borderRadius:14,border:"1.5px solid #fed7aa",display:"flex",alignItems:"center",gap:12}}>
            <i className="ti ti-alert-circle" style={{fontSize:22,color:"#c2410c",flexShrink:0}}></i>
            <div>
              <div style={{fontSize:16,fontWeight:800,color:"#c2410c"}}>
                {byStatus("waiting").length+byStatus("trialing").length+byStatus("waiting_buy").length} ราย ยังไม่ซื้อเครื่อง
              </div>
              <div style={{fontSize:14,color:"#92400e",marginTop:3}}>
                รอทดลอง {byStatus("waiting").length} · กำลังทดลอง {byStatus("trialing").length} · รอซื้อ {byStatus("waiting_buy").length}
              </div>
            </div>
          </div>
          </>
        )}

        {/* ── SEARCH BAR (non-summary) ── */}
        {tab!=="summary" && (
          <div style={{position:"relative"}}>
            <i className="ti ti-search" style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",fontSize:15,color:"#94a3b8"}}></i>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาชื่อ / HN..."
              style={{...IS,paddingLeft:33,border:`1px solid ${T.line}`}}/>
          </div>
        )}

        {/* ── WAITING TAB — รอทดลอง ── */}
        {tab==="waiting" && byStatus("waiting").map(a=>{
          const h=hospitals.find(x=>x.id===a.hospId);
          const c=hc(a.hospId,hospitals);
          return (
            <div key={a.id} style={{background:T.card,border:"1px solid #e2e8f0",borderRadius:14,overflow:"hidden"}}>
             <div style={{padding:"14px 16px",display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:44,height:44,borderRadius:12,background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,fontWeight:800,color:c.text,flexShrink:0}}>
                {(a.name||"?")[0]}
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:15,fontWeight:700,color:T.navy}}>{a.name}</div>
                <div style={{fontSize:13,color:T.faint,marginTop:2}}>HN {a.hn} · {h?.name}</div>
                {a.phone && (
                  <a href={`tel:${a.phone}`} style={{marginTop:6,display:"inline-flex",alignItems:"center",gap:6,padding:"6px 12px",borderRadius:9,background:"#ecfdf5",border:"1px solid #6ee7b7",color:"#047857",fontSize:14,fontWeight:800,textDecoration:"none"}}>
                    <i className="ti ti-phone-call" style={{fontSize:15}}></i>โทร {a.phone}
                  </a>
                )}
                {a.note && <div style={{fontSize:13,color:T.faint,marginTop:2}}>{a.note}</div>}
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontSize:13,color:T.faint,marginBottom:7}}>{fmtDate(a.date)}</div>
                <button onClick={()=>startTrial(a.id)}
                  style={{padding:"8px 16px",fontSize:14,fontWeight:700,borderRadius:10,background:"#7c3aed",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6}}>
                  <i className="ti ti-device-heart-monitor" style={{fontSize:14}}></i>เริ่มทดลอง
                </button>
              </div>
             </div>
             <div style={{padding:"9px 16px",background:"#fffbeb",borderTop:"0.5px solid #fde68a",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
               <span style={{fontSize:14,fontWeight:700,color:"#92400e"}}>📅 วันนัดรับเครื่อง (หลังติดต่อผู้ป่วยแล้ว)</span>
               <input type="date" value={a.pickupDate||""} onChange={e=>upd(a.id,{pickupDate:e.target.value})}
                 style={{padding:"6px 10px",fontSize:14,border:"1px solid #fcd34d",borderRadius:8,background:"white",fontFamily:FONT}}/>
               {a.pickupDate ? <span style={{fontSize:13,color:"#059669",fontWeight:700}}>✓ นัดแล้ว {fmtDate(a.pickupDate)} — รับเครื่องแล้วกด "เริ่มทดลอง"</span> : <span style={{fontSize:13,color:"#b45309"}}>ยังไม่ได้นัดรับเครื่อง</span>}
             </div>
             <CpapRequestInfo a={a} />
            </div>
          );
        })}
        {tab==="waiting" && byStatus("waiting").length===0 && (
          <div style={{textAlign:"center",padding:"40px",color:T.faint}}>
            <i className="ti ti-check-circle" style={{fontSize:36,color:"#10b981"}}></i>
            <div style={{marginTop:10,fontSize:15,fontWeight:600,color:"#059669"}}>ไม่มีผู้ป่วยรอทดลอง</div>
          </div>
        )}

        {/* ── TRIALING TAB — กำลังทดลอง ── */}
        {tab==="trialing" && byStatus("trialing").map(a=>{
          const h=hospitals.find(x=>x.id===a.hospId);
          const c=hc(a.hospId,hospitals);
          const trials=a.cpapTrials||[];
          return (
            <div key={a.id} style={{background:T.card,border:"1.5px solid #ddd6fe",borderRadius:14}}>
              {/* Patient header */}
              <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",background:"#fafaff",borderRadius:"14px 14px 0 0",borderBottom:"1px solid #e2e8f0"}}>
                <div style={{width:40,height:40,borderRadius:11,background:c.bg,border:`1.5px solid ${c.dot}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,color:c.text,flexShrink:0}}>
                  {(a.name||"?")[0]}
                </div>
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:700,color:T.navy}}>{a.name}</div>
                  <div style={{fontSize:13,color:T.faint}}>HN {a.hn} · {h?.name}</div>
                  {a.phone&&<div style={{fontSize:13,color:"#059669",fontWeight:600,display:"flex",alignItems:"center",gap:4,marginTop:1}}><i className="ti ti-phone" style={{fontSize:12}}></i>{a.phone}</div>}
                </div>
                <button onClick={()=>finishTrial(a.id)}
                  style={{padding:"8px 14px",fontSize:14,fontWeight:700,borderRadius:10,background:"#1e40af",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:5,flexShrink:0}}>
                  <i className="ti ti-check" style={{fontSize:14}}></i>ทดลองเสร็จแล้ว
                </button>
              </div>

              {/* Trial cards */}
              <div style={{padding:"12px 14px",display:"flex",flexDirection:"column",gap:10}}>
                {trials.length===0 && (
                  <div style={{padding:"10px 13px",background:"#f5f3ff",borderRadius:10,border:"1px solid #a78bfa",fontSize:14,color:"#7c3aed"}}>
                    <i className="ti ti-edit" style={{marginRight:6}}></i>
                    กรุณากรอกรายละเอียดเครื่องทดลองด้านล่าง
                  </div>
                )}
                <TrialActionBar a={a} onAddModel={()=>addTrialSlot(a.id)} onBack={()=>backToWaiting(a.id)} onCancel={(r)=>cancelTrial(a.id,r)} />
                {trials.map((tr,i)=>({tr,i})).filter(({tr,i})=>i===0||(tr.model&&tr.model!=="(รอกรอกรุ่น)")||tr.serialNo||tr.dn||tr.note||tr.maskModel||tr.pdfDataUrl).map(({tr,i})=>(
                  <div key={tr.id||i} style={{background:"white",borderRadius:12,border:"1.5px solid #a78bfa",padding:"14px"}}>
                    <div style={{fontSize:14,fontWeight:700,color:"#7c3aed",marginBottom:12,display:"flex",alignItems:"center",gap:7}}>
                      <span style={{width:24,height:24,borderRadius:"50%",background:"#7c3aed",color:"white",fontSize:13,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</span>
                      รุ่นที่ {i+1} — กรอกรายละเอียด
                      {i>0 && (
                        <button onClick={()=>setAppointments(p=>p.map(x=>x.id===a.id?{...x,cpapTrials:(x.cpapTrials||[]).filter((_,k)=>k!==i)}:x))}
                          style={{marginLeft:"auto",padding:"4px 10px",fontSize:12,fontWeight:700,borderRadius:7,border:"1px solid #fecaca",background:"#fef2f2",color:"#dc2626",cursor:"pointer",fontFamily:FONT}}>ลบรุ่นนี้</button>
                      )}
                    </div>

                    {/* Row 1: Model */}
                    <div style={{marginBottom:10}}>
                      <div style={{fontSize:12,color:"#7c3aed",fontWeight:700,marginBottom:4}}>รุ่นเครื่อง CPAP/BiPAP</div>
                      <select value={["(รอกรอกรุ่น)"].includes(tr.model)?"":tr.model||""}
                        onChange={e=>updTr(a.id,i,"model",e.target.value)}
                        style={{width:"100%",padding:"9px 12px",fontSize:14,fontWeight:600,border:"1.5px solid #a78bfa",borderRadius:9,outline:"none",background:"white",color:"#111827",boxSizing:"border-box"}}>
                        <option value="">— เลือกรุ่น CPAP/BiPAP —</option>
                        {CPAP_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>

                    {/* Row 2: S/N + DN */}
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                      <div>
                        <div style={{fontSize:12,color:"#7c3aed",fontWeight:700,marginBottom:4}}>Serial No. (S/N)</div>
                        <input value={tr.serialNo||""} onChange={e=>updTr(a.id,i,"serialNo",e.target.value)}
                          placeholder="SN-XXXXXXXX"
                          style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",fontFamily:"monospace",boxSizing:"border-box"}}/>
                      </div>
                      <div>
                        <div style={{fontSize:12,color:"#7c3aed",fontWeight:700,marginBottom:4}}>DN (Delivery Note)</div>
                        <input value={tr.dn||""} onChange={e=>updTr(a.id,i,"dn",e.target.value)}
                          placeholder="DN-XXXX"
                          style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",fontFamily:"monospace",boxSizing:"border-box"}}/>
                      </div>
                    </div>

                    {/* Row 3: Mask model + Size */}
                    <div style={{marginBottom:10}}>
                      <div style={{fontSize:12,color:"#7c3aed",fontWeight:700,marginBottom:4}}>รุ่น Mask + ขนาด</div>
                      <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:8}}>
                        <select value={tr.maskModel||""} onChange={e=>updTr(a.id,i,"maskModel",e.target.value)}
                          style={{padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",width:"100%"}}>
                          <option value="">— เลือก Mask —</option>
                          {MASK_MODELS.map(m=><option key={m} value={m}>{m}</option>)}
                        </select>
                        {tr.maskModel && tr.maskModel!=="อื่นๆ (พิมพ์เอง)" && (
                          <select value={tr.maskSize||""} onChange={e=>updTr(a.id,i,"maskSize",e.target.value)}
                            style={{padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",minWidth:90}}>
                            <option value="">ขนาด</option>
                            {MASK_SIZES.map(s=><option key={s} value={s}>{s}</option>)}
                          </select>
                        )}
                      </div>
                      {tr.maskModel==="อื่นๆ (พิมพ์เอง)" && (
                        <input value={tr.maskOther||""} onChange={e=>updTr(a.id,i,"maskOther",e.target.value)}
                          placeholder="ระบุรุ่น Mask..."
                          style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",marginTop:7,boxSizing:"border-box"}}/>
                      )}
                    </div>

                    {/* Row 4: Dates */}
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                      <div>
                        <div style={{fontSize:12,color:"#059669",fontWeight:700,marginBottom:4}}>📅 วันเริ่มทดลอง</div>
                        <input type="date" value={tr.trialDate||""} onChange={e=>updTr(a.id,i,"trialDate",e.target.value)}
                          style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #86efac",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box"}}/>
                      </div>
                      <div>
                        <div style={{fontSize:12,color:"#dc2626",fontWeight:700,marginBottom:4}}>📅 วันคืนเครื่อง</div>
                        <input type="date" value={tr.returnDate||""} onChange={e=>updTr(a.id,i,"returnDate",e.target.value)}
                          style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #fca5a5",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box"}}/>
                      </div>
                    </div>

                    {/* Row 5: Pressure note */}
                    <div style={{marginBottom:10}}>
                      <div style={{fontSize:12,color:"#7c3aed",fontWeight:700,marginBottom:4}}>แรงดัน / Pressure / หมายเหตุ</div>
                      <input value={tr.note||""} onChange={e=>updTr(a.id,i,"note",e.target.value)}
                        placeholder="เช่น APAP 6-12 cmH₂O, ปรับ Auto, ใช้ได้ดี..."
                        style={{width:"100%",padding:"8px 10px",fontSize:14,border:"1px solid #ddd6fe",borderRadius:8,outline:"none",background:"white",color:"#111827",boxSizing:"border-box"}}/>
                    </div>

                    <TrialSalesControls tr={tr} idx={i} onUpdate={(ix,k,v)=>updTr(a.id,ix,k,v)} returnDate={tr.returnDate||""} setReturn={()=>{}} />
                    {/* Row 6: PDF attachment */}
                    <div>
                      <div style={{fontSize:12,color:"#dc2626",fontWeight:700,marginBottom:5,display:"flex",alignItems:"center",gap:4}}>
                        <i className="ti ti-file-type-pdf" style={{fontSize:14}}></i>แนบผลการทดลองรุ่นที่ {i+1} (PDF)
                      </div>
                      {tr.pdfDataUrl ? (
                        <div style={{padding:"8px 12px",background:"#f0fdf4",borderRadius:9,border:"1px solid #86efac",display:"flex",alignItems:"center",gap:9}}>
                          <i className="ti ti-file-check" style={{fontSize:18,color:"#059669",flexShrink:0}}></i>
                          <span style={{fontSize:13,fontWeight:600,color:"#166534",flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{tr.pdfFileName||"ผลทดลอง.pdf"}</span>
                          <button onClick={()=>openPdfUrl(tr.pdfDataUrl)}
                            style={{padding:"5px 11px",fontSize:13,fontWeight:700,borderRadius:8,background:"#059669",color:"white",border:"none",cursor:"pointer",flexShrink:0}}>
                            <i className="ti ti-printer" style={{marginRight:3,fontSize:12}}></i>Print
                          </button>
                          <button onClick={()=>updTrObj(a.id,i,{pdfDataUrl:"",pdfFileName:""})}
                            style={{padding:"5px 9px",fontSize:13,borderRadius:8,border:"1px solid #fecaca",background:"white",color:"#dc2626",cursor:"pointer",flexShrink:0}}>ลบ</button>
                        </div>
                      ) : (
                        <label style={{display:"flex",alignItems:"center",gap:9,padding:"10px 14px",borderRadius:9,border:"1.5px dashed #fca5a5",background:"#fff5f5",cursor:"pointer"}}>
                          <i className="ti ti-upload" style={{fontSize:17,color:"#dc2626",flexShrink:0}}></i>
                          <span style={{fontSize:14,color:"#dc2626",fontWeight:500}}>คลิกเพื่อแนบ PDF ผลทดลองรุ่นนี้</span>
                          <input type="file" accept=".pdf,application/pdf" style={{display:"none"}} onChange={e=>{
                            const file=e.target.files?.[0]; if(!file) return;
                            const reader=new FileReader();
                            reader.onload=ev=>updTrObj(a.id,i,{pdfDataUrl:ev.target.result,pdfFileName:file.name});
                            reader.readAsDataURL(file); e.target.value="";
                          }}/>
                        </label>
                      )}
                    </div>
                  </div>
                ))}

                {/* Add trial button */}
                {trials.length<3 && (
                  <button onClick={()=>addTrialSlot(a.id)}
                    style={{padding:"10px",fontSize:14,fontWeight:700,borderRadius:10,border:"1.5px dashed #a78bfa",background:"transparent",color:"#7c3aed",cursor:"pointer",fontFamily:FONT,width:"100%",marginTop:4}}>
                    <i className="ti ti-plus" style={{marginRight:6}}></i>
                    เพิ่มรุ่นที่ {trials.length+1} ({trials.length}/3)
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {tab==="trialing" && byStatus("trialing").length===0 && (
          <div style={{textAlign:"center",padding:"40px",color:T.faint}}>
            <i className="ti ti-device-heart-monitor" style={{fontSize:36,color:"#a78bfa"}}></i>
            <div style={{marginTop:10,fontSize:15,fontWeight:600,color:"#7c3aed"}}>ไม่มีผู้ป่วยกำลังทดลอง</div>
          </div>
        )}

        {/* ── WAITING BUY TAB — รอซื้อเครื่อง ── */}
        {tab==="waiting_buy" && byStatus("waiting_buy").length>0 && (
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:4}}><CpapCriteriaBtn /></div>
        )}
        {tab==="waiting_buy" && byStatus("waiting_buy").map(a=>(
          <PurchaseCard key={a.id} a={a} hospitals={hospitals} isAdmin={isAdmin} salesList={salesList}
            onDecision={decide} onUndo={undoDecision} onOtherBuy={setOtherBuy} onBackToTrial={backToTrialing}
            onPurchaseChange={(id,newPurch)=>setAppointments(p=>p.map(x=>x.id===id?{...x,cpapPurchase:newPurch}:x))}
          />
        ))}
        {tab==="waiting_buy" && byStatus("waiting_buy").length===0 && (
          <div style={{textAlign:"center",padding:"40px",color:T.faint}}>
            <i className="ti ti-shopping-cart" style={{fontSize:36,color:"#93c5fd"}}></i>
            <div style={{marginTop:10,fontSize:15,fontWeight:600,color:"#1e40af"}}>ไม่มีผู้ป่วยรอซื้อเครื่อง</div>
          </div>
        )}

        {/* ── BOUGHT OTHER TAB — ซื้อกับบริษัทอื่น ── */}
        {tab==="bought_other" && byStatus("bought_other").map(a=>(
          <PurchaseCard key={a.id} a={a} hospitals={hospitals} isAdmin={isAdmin} salesList={salesList}
            onDecision={decide} onUndo={undoDecision} onOtherBuy={setOtherBuy} onBackToTrial={backToTrialing}
            onPurchaseChange={(id,newPurch)=>setAppointments(p=>p.map(x=>x.id===id?{...x,cpapPurchase:newPurch}:x))}
          />
        ))}
        {tab==="bought_other" && byStatus("bought_other").length===0 && (
          <div style={{textAlign:"center",padding:"40px",color:T.faint}}>
            <div style={{marginTop:10,fontSize:15,fontWeight:600,color:"#c2410c"}}>ไม่มีผู้ป่วยที่ซื้อกับบริษัทอื่น</div>
          </div>
        )}

        {/* ── PURCHASED TAB — ซื้อแล้ว ── */}
        {tab==="purchased" && byStatus("purchased").map(a=>{
          const h=hospitals.find(x=>x.id===a.hospId);
          const c=hc(a.hospId,hospitals);
          const purch=a.cpapPurchase||{};
          const billing=BILLING.find(b=>b.key===(purch.billingStatus||"pending"))||BILLING[0];
          const com=Math.round((purch.price||0)*(purch.commissionRate??2)/100);
          return <PurchasedCard key={a.id} a={a} h={h} c={c} purch={purch} billing={billing} com={com} isAdmin={isAdmin} salesList={salesList}
            onDecision={decide} onUndo={undoDecision} onOtherBuy={setOtherBuy} onBackToTrial={backToTrialing}
            onPurchaseChange={(id,newPurch)=>setAppointments(p=>p.map(x=>x.id===id?{...x,cpapPurchase:newPurch}:x))}/>;
        })}
        {tab==="purchased" && byStatus("purchased").length===0 && (
          <div style={{textAlign:"center",padding:"40px",color:T.faint}}>
            <i className="ti ti-check-circle" style={{fontSize:36,color:"#6ee7b7"}}></i>
            <div style={{marginTop:10,fontSize:15,fontWeight:600,color:"#059669"}}>ยังไม่มีการซื้อ</div>
          </div>
        )}

      </div>
    </div>
  );
}


// ── Search View ───────────────────────────────────────────────────────────────
// ── ประวัติผู้ป่วยแบบละเอียด (หน้าค้นหา) ─────────────────────────────────────
function cpapStageOf(a) {
  const dec = a?.cpapDecision||"";
  if(["purchased_after_trial","purchase_direct"].includes(dec)) return "purchased";
  if(dec==="purchase_other") return "bought_other";
  if(dec==="trial_force") return "trialing";
  if(dec==="waiting_force") return "waiting";
  if(dec==="finished_trial") return "waiting_buy";
  const today = new Date().toISOString().split("T")[0];
  const trials = a?.cpapTrials||[];
  const withModel = trials.filter(t=>t.model&&t.model!=="(รอกรอกรุ่น)");
  if(dec==="trial"||trials.length>0) {
    const allRet = withModel.length>0 && withModel.every(t=>t.returnDate&&t.returnDate<=today);
    return allRet ? "waiting_buy" : "trialing";
  }
  return "waiting";
}

const JOURNEY_LABEL_FULL = { scheduled:"รอตรวจ", tested:"ตรวจแล้ว", waiting_result:"รอแพทย์อ่านผล", result_ready:"ผลออกแล้ว", consulted:"ฟังผลแล้ว", trialed:"ทดลอง CPAP", received_device:"รับเครื่องแล้ว" };

function PatientHistory({ a, appointments, isHosp, hospId }) {
  const related = appointments.filter(x=>x.hn && x.hn===a.hn && x.status!=="cancelled" && (!isHosp || x.hospId===hospId));
  const sleeps  = related.filter(x=>x.apptType==="sleep_test").sort((x,y)=>(y.date||"").localeCompare(x.date||""));
  const cpap    = related.find(x=>x.apptType==="cpap_trial");
  const src     = cpap || a;
  const sleep   = sleeps.find(x=>x.sleepReport?.ahi||x.sleepReport?.ahiLevel) || sleeps[0];
  const rep     = sleep?.sleepReport || {};
  const lv      = AHI_LEVELS.find(l=>l.key===rep.ahiLevel);
  const pt      = PAYMENT_TYPES.find(x=>x.key===(src.paymentType||a.paymentType));
  const bmi     = (src.weight && src.height) ? (Number(src.weight)/Math.pow(Number(src.height)/100,2)).toFixed(1) : null;
  const ahiVal  = rep.ahi || src.psgAhi || "";
  const sbN = toScore(src.stopBang||sleep?.stopBang,8);
  const esRaw = src.ess ?? sleep?.ess;
  const esN = esRaw==="NA" ? null : toScore(esRaw,24);
  const stage = cpap ? cpapStageOf(cpap) : null;
  const STG = { waiting:["รอทดลอง","#d97706","#fef9c3"], trialing:["กำลังทดลอง","#7c3aed","#ede9fe"], waiting_buy:["รอซื้อเครื่อง","#1e40af","#dbeafe"], purchased:["ซื้อแล้ว","#059669","#d1fae5"], bought_other:["ซื้อกับบริษัทอื่น","#c2410c","#ffedd5"] };
  const trials = (cpap?.cpapTrials||[]).filter(t=>(t.model&&t.model!=="(รอกรอกรุ่น)")||t.trialDate);
  const purch  = cpap?.cpapPurchase||{};
  const KV = ({k,v}) => (v===""||v==null) ? null : (
    <div style={{ minWidth:110 }}><div style={{ fontSize:12, color:T.faint }}>{k}</div><div style={{ fontSize:14, fontWeight:700, color:T.navy }}>{v}</div></div>
  );
  const Sec = ({title,icon,col,children}) => (
    <div style={{ padding:"10px 16px", borderTop:`0.5px solid ${T.line}` }}>
      <div style={{ fontSize:13, fontWeight:800, color:col, marginBottom:7, display:"flex", alignItems:"center", gap:6 }}><i className={`ti ${icon}`} style={{ fontSize:14 }}></i>{title}</div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:"8px 18px" }}>{children}</div>
    </div>
  );
  const body = [
    { id:"info" },
  ];
  return (
    <div style={{ background:"#fcfcff" }}>
      <Sec title="ข้อมูลผู้ป่วย" icon="ti-user" col="#1e40af">
        <KV k="อายุ" v={src.age?`${src.age} ปี`:""}/><KV k="น้ำหนัก" v={src.weight?`${src.weight} กก.`:""}/><KV k="ส่วนสูง" v={src.height?`${src.height} ซม.`:""}/>
        <KV k="BMI" v={bmi}/><KV k="รอบคอ" v={src.neck?`${src.neck} ซม.`:""}/><KV k="สิทธิ์การรักษา" v={pt?.label}/>
        <KV k="VN" v={src.vn}/><KV k="ID Line" v={src.lineId}/><KV k="เบอร์โทร" v={a.phone}/>
      </Sec>
      {(sleep || src.psgAhi || ahiVal || sbN!=null || esN!=null) && (
        <Sec title="ผลตรวจการนอนหลับ (Sleep Test / PSG)" icon="ti-moon-stars" col="#5b21b6">
          <KV k="วันที่ตรวจ" v={sleep?.date?fmtReqDate(sleep.date):(src.psgDate?fmtReqDate(src.psgDate):"")}/>
          <KV k="ชนิด" v={sleep?.sleepTestType?(sleep.sleepTestType==="split_night"?"Split Night":"Full Night"):(src.psgType?`PSG Type ${src.psgType}`:"")}/>
          <KV k="AHI" v={ahiVal?`${ahiVal} ครั้ง/ชม.`:""}/>
          <KV k="ระดับ" v={lv?.label}/>
          <KV k="แพทย์ผู้อ่านผล" v={rep.doctorName}/>
          <KV k="วันที่ออกรายงาน" v={rep.reportDate?fmtReqDate(rep.reportDate):""}/>
          <KV k="นัดฟังผล" v={src.psgResultDate?fmtReqDate(src.psgResultDate):""}/>
          <KV k="STOP-Bang" v={sbN!=null?`${sbN}/8 (${stopBangInfo(sbN).label})`:""}/>
          <KV k="Epworth (ESS)" v={esN!=null?`${esN}/24 (${essInfo(esN).label})`:""}/>
          <KV k="สถานะตรวจ" v={sleep?(JOURNEY_LABEL_FULL[sleep.journeyStatus]||""):""}/>
          {rep.notes && <div style={{ flexBasis:"100%", fontSize:13, color:T.muted }}>หมายเหตุแพทย์: {rep.notes}</div>}
          {sleep && rep.pdfDataUrl && (!isHosp || (rep.sharedWithHosps||[]).includes(hospId)) && (
            <button onClick={()=>openPdfUrl(rep.pdfDataUrl,rep.pdfFileName||"sleep-report.pdf")}
              style={{ padding:"6px 12px", fontSize:13, fontWeight:700, borderRadius:8, background:"#dc2626", color:"white", border:"none", cursor:"pointer", fontFamily:FONT }}>
              ดู / Print รายงาน Sleep Report
            </button>
          )}
        </Sec>
      )}
      {cpap && stage && (
        <Sec title="การทดลอง / การซื้อเครื่อง CPAP" icon="ti-device-heart-monitor" col="#7c3aed">
          <div style={{ flexBasis:"100%" }}>
            <span style={{ fontSize:13, fontWeight:800, padding:"3px 11px", borderRadius:9, background:STG[stage][2], color:STG[stage][1] }}>{STG[stage][0]}</span>
          </div>
          <KV k="วันที่ขอทดลอง" v={cpap.requestedAt?fmtReqDate(cpap.requestedAt):(cpap.date?fmtReqDate(cpap.date):"")}/>
          <KV k="เครื่องที่ขอ" v={cpap.trialModel?`${cpap.trialBrand||""} ${cpap.trialModel}`.trim():""}/>
          <KV k="นัดรับเครื่อง" v={cpap.pickupDate?fmtReqDate(cpap.pickupDate):""}/>
          <KV k="นัดฟังผลหลังทดลอง" v={cpap.trialFollowDate?fmtReqDate(cpap.trialFollowDate):""}/>
          {trials.map((tr,i)=>(
            <div key={i} style={{ flexBasis:"100%", padding:"8px 11px", background:"#faf5ff", border:"1px solid #ede9fe", borderRadius:9 }}>
              <div style={{ fontSize:13, fontWeight:800, color:"#6d28d9", marginBottom:4 }}>เครื่องทดลองที่ {i+1}: {tr.model&&tr.model!=="(รอกรอกรุ่น)"?tr.model:"—"}</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 18px" }}>
                <KV k="เริ่มทดลอง" v={tr.trialDate?fmtReqDate(tr.trialDate):""}/><KV k="กำหนดคืน" v={tr.returnDate?fmtReqDate(tr.returnDate):""}/>
                <KV k="Mask" v={tr.maskModel?(tr.maskModel==="อื่นๆ (พิมพ์เอง)"?tr.maskOther:tr.maskModel)+(tr.maskSize?` (${tr.maskSize})`:""):""}/>
                <KV k="แรงดัน/หมายเหตุ" v={tr.note}/>
                <KV k="ขยายเวลา" v={(tr.extensions||[]).length?`${tr.extensions.length} ครั้ง`:""}/>
              </div>
              <TrialResultFiles tr={tr} />
            </div>
          ))}
          {(stage==="purchased") && (
            <div style={{ flexBasis:"100%", padding:"8px 11px", background:"#f0fdf4", border:"1px solid #86efac", borderRadius:9, display:"flex", flexWrap:"wrap", gap:"6px 18px" }}>
              <KV k="ซื้อเครื่อง" v={purch.model}/><KV k="วันที่ซื้อ" v={purch.purchaseDate?fmtReqDate(purch.purchaseDate):""}/>
              <KV k="Mask ที่ซื้อ" v={purch.maskModel}/><KV k="S/N" v={purch.serialNo}/>
              {!isHosp && <KV k="ราคา" v={purch.price?`${Number(purch.price).toLocaleString()} ฿`:""}/>}
            </div>
          )}
          {stage==="bought_other" && (
            <div style={{ flexBasis:"100%", padding:"8px 11px", background:"#fff7ed", border:"1px solid #fed7aa", borderRadius:9, display:"flex", flexWrap:"wrap", gap:"6px 18px" }}>
              <KV k="ซื้อกับบริษัท" v={cpap.cpapOtherBuy?.company}/><KV k="หมายเหตุ" v={cpap.cpapOtherBuy?.note}/>
            </div>
          )}
          {((cpap.trialOrder)||(cpap.otherCompanies||[]).length>0) && (
            <div style={{ flexBasis:"100%", fontSize:13, color:"#5b21b6" }}>
              <span style={{ color:T.faint }}>ลำดับทดลองกับบริษัทต่างๆ: </span>
              <b>{[ ...(cpap.trialOrder?[{o:Number(cpap.trialOrder),n:"3N"}]:[]), ...(cpap.otherCompanies||[]).filter(x=>x.order).map(x=>({o:Number(x.order),n:x.name.split(" (")[0]})) ].sort((x,y)=>x.o-y.o).map(x=>`${x.o}. ${x.n}`).join(" → ")||"—"}</b>
              {(cpap.otherCompanies||[]).map((o,i)=><span key={i}> · {o.name.split(" (")[0]}{o.date?` ${fmtReqDate(o.date)}`:""}</span>)}
            </div>
          )}
        </Sec>
      )}
    </div>
  );
}

function SearchView({ user, appointments, hospitals }) {
  const [q, setQ] = useState("");

  const isHosp = user.role==="hospital";

  // Filter base appointments for this user
  const pool = appointments.filter(a =>
    a.status!=="cancelled" &&
    (isHosp ? a.hospId===user.hospId : true)
  );

  // Search
  const trimQ = q.trim().toLowerCase();
  const results = trimQ.length<1 ? [] : pool.filter(a =>
    a.name?.toLowerCase().includes(trimQ) ||
    a.hn?.toLowerCase().includes(trimQ) ||
    a.phone?.toLowerCase().includes(trimQ)
  ).sort((a,b)=>b.date.localeCompare(a.date)).filter((a,i,arr)=> !a.hn || arr.findIndex(x=>x.hn===a.hn&&x.hospId===a.hospId)===i); // newest first, 1 การ์ดต่อผู้ป่วย

  const fmtDateTH = s => {
    if(!s) return "—";
    const d=new Date(s);
    const months=["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()+543}`;
  };

  const JOURNEY_LABEL = {
    scheduled:"รอตรวจ", tested:"ตรวจแล้ว", waiting_result:"รอแพทย์อ่านผล",
    result_ready:"ผลออกแล้ว", consulted:"ฟังผลแล้ว",
    trialed:"ทดลอง CPAP", received_device:"รับเครื่องแล้ว",
  };
  const JOURNEY_COLOR = {
    scheduled:["#dbeafe","#1e40af"], tested:["#ede9fe","#5b21b6"],
    waiting_result:["#fef9c3","#92400e"], result_ready:["#d1fae5","#065f46"],
    consulted:["#d1fae5","#059669"], trialed:["#ede9fe","#7c3aed"],
    received_device:["#dcfce7","#166534"],
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%", fontFamily:FONT }}>

      {/* Search bar — sticky */}
      <div style={{ padding:"16px 20px", borderBottom:`1px solid ${T.line}`, background:T.card, flexShrink:0 }}>
        <div style={{ fontSize:16, fontWeight:800, color:T.navy, marginBottom:14, display:"flex", alignItems:"center", gap:8 }}>
          <i className="ti ti-search" style={{ fontSize:18, color:T.blue }}></i>
          ค้นหาผู้ป่วย
        </div>
        {/* Search input */}
        <div style={{ position:"relative" }}>
          <i className="ti ti-search" style={{ position:"absolute", left:13, top:"50%", transform:"translateY(-50%)", fontSize:18, color:q?T.blue:"#94a3b8", pointerEvents:"none" }}></i>
          <input
            autoFocus
            value={q}
            onChange={e=>setQ(e.target.value)}
            placeholder="พิมพ์ชื่อผู้ป่วย, HN, หรือเบอร์โทร..."
            style={{ width:"100%", padding:"13px 44px 13px 42px", fontSize:16, border:`2px solid ${q?T.blue:T.line}`, borderRadius:14, outline:"none", background:"white", color:T.navy, fontFamily:FONT, boxSizing:"border-box", transition:"border-color .15s" }}
          />
          {q && (
            <button onClick={()=>setQ("")}
              style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", width:26,height:26,borderRadius:"50%",border:"none",background:"#e2e8f0",color:"#64748b",cursor:"pointer",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center" }}>
              ×
            </button>
          )}
        </div>

        {/* Stats */}
        {trimQ && (
          <div style={{ marginTop:10, fontSize:14, color:T.muted }}>
            {results.length>0
              ? <><span style={{ fontWeight:700, color:T.navy }}>{results.length}</span> รายการที่ค้นพบสำหรับ <span style={{ color:T.blue, fontWeight:600 }}>"{q}"</span></>
              : <span style={{ color:T.red }}>ไม่พบผู้ป่วยที่ค้นหา "{q}"</span>
            }
          </div>
        )}
      </div>

      {/* Results */}
      <div style={{ flex:1, overflowY:"auto", minHeight:0, padding:"12px 20px", display:"flex", flexDirection:"column", gap:8 }}>

        {/* Empty state */}
        {!trimQ && (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"60%", gap:14, color:T.faint }}>
            <div style={{ width:72,height:72,borderRadius:20,background:T.surf,border:`1px solid ${T.line}`,display:"flex",alignItems:"center",justifyContent:"center" }}>
              <i className="ti ti-search" style={{ fontSize:34,color:"#94a3b8" }}></i>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:17, fontWeight:700, color:T.muted }}>ค้นหาผู้ป่วย</div>
              <div style={{ fontSize:14, color:T.faint, marginTop:6 }}>พิมพ์ชื่อ, HN หรือเบอร์โทรด้านบน</div>
              <div style={{ fontSize:14, color:T.faint, marginTop:4 }}>ค้นหาข้ามทุกเดือน ทุกปีได้เลย</div>
            </div>
            {/* Tip */}
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"center", marginTop:4 }}>
              {["ค้นจาก HN","ค้นจากชื่อ","ค้นจากเบอร์"].map(t=>(
                <span key={t} style={{ fontSize:13, padding:"4px 12px", borderRadius:20, background:T.blueL, color:T.blue, fontWeight:500 }}>{t}</span>
              ))}
            </div>
          </div>
        )}

        {/* No results */}
        {trimQ && results.length===0 && (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"50%", gap:10 }}>
            <i className="ti ti-mood-empty" style={{ fontSize:40, color:"#94a3b8" }}></i>
            <div style={{ fontSize:16, fontWeight:600, color:T.muted }}>ไม่พบ "{q}"</div>
            <div style={{ fontSize:14, color:T.faint }}>ลองค้นด้วยชื่อเต็ม, HN, หรือเบอร์โทรอีกครั้ง</div>
          </div>
        )}

        {/* Result cards */}
        {results.map(a => {
          const h  = hospitals.find(x=>x.id===a.hospId);
          const c  = hc(a.hospId, hospitals);
          const jl = JOURNEY_LABEL[a.journeyStatus] || a.journeyStatus;
          const jc = JOURNEY_COLOR[a.journeyStatus] || ["#f1f5f9","#64748b"];
          const lv = AHI_LEVELS.find(l=>l.key===a.sleepReport?.ahiLevel);
          const pt = PAYMENT_TYPES.find(p=>p.key===a.paymentType);

          return (
            <div key={a.id} style={{ background:T.card, border:`1px solid ${T.line}`, borderRadius:14, overflow:"hidden", transition:"box-shadow .15s" }}>
              {/* Top row */}
              <div style={{ display:"flex", alignItems:"center", gap:12, padding:"13px 16px" }}>
                {/* Avatar */}
                <div style={{ width:44, height:44, borderRadius:13, background:c.bg, border:`1.5px solid ${c.dot}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:800, color:c.text, flexShrink:0 }}>
                  {(a.name||"?").trim()[0]}
                </div>

                {/* Info */}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:16, fontWeight:700, color:T.navy, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    {/* Highlight match */}
                    {a.name}
                  </div>
                  <div style={{ fontSize:14, color:T.faint, marginTop:2, display:"flex", gap:8, flexWrap:"wrap" }}>
                    <span style={{ fontFamily:"monospace", background:T.surf, padding:"1px 7px", borderRadius:6, fontSize:13, color:T.ink, fontWeight:600 }}>HN {a.hn}</span>
                    {a.phone && <span>{a.phone}</span>}
                  </div>
                </div>

                {/* Date */}
                <div style={{ textAlign:"right", flexShrink:0 }}>
                  <div style={{ fontSize:14, fontWeight:700, color:T.ink }}>{fmtDateTH(a.date)}</div>
                  <div style={{ fontSize:13, color:c.text, marginTop:2 }}>{h?.name||"—"}</div>
                </div>
              </div>

              {/* Badges row */}
              <div style={{ padding:"0 16px 12px", display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
                {/* Type */}
                <span style={{ fontSize:12, padding:"3px 9px", borderRadius:8, background:a.apptType==="cpap_trial"?"#ede9fe":"#dbeafe", color:a.apptType==="cpap_trial"?"#5b21b6":"#1e40af", fontWeight:700 }}>
                  {a.apptType==="cpap_trial"?"ทดลอง CPAP":"Sleep Test"}
                </span>
                {/* Sleep test type */}
                {a.sleepTestType && (
                  <span style={{ fontSize:12, padding:"3px 9px", borderRadius:8, background:a.sleepTestType==="split_night"?"#ede9fe":"#eff6ff", color:a.sleepTestType==="split_night"?"#5b21b6":"#1e40af", fontWeight:600 }}>
                    {a.sleepTestType==="split_night"?"Split Night":"Full Night"}
                  </span>
                )}
                {/* Journey */}
                <span style={{ fontSize:12, padding:"3px 9px", borderRadius:8, background:jc[0], color:jc[1], fontWeight:600 }}>
                  {jl}
                </span>
                {/* Payment type */}
                {pt && (
                  <span style={{ fontSize:12, padding:"3px 9px", borderRadius:8, background:pt.bg, color:pt.color, fontWeight:600, display:"flex", alignItems:"center", gap:3 }}>
                    {pt.fastResult && <i className="ti ti-bolt" style={{ fontSize:11 }}></i>}
                    {pt.short}
                  </span>
                )}
                {/* AHI result badge */}
                {lv && (
                  <span style={{ fontSize:12, padding:"3px 10px", borderRadius:8, background:lv.bg, color:lv.color, fontWeight:700, marginLeft:"auto", display:"flex", alignItems:"center", gap:4 }}>
                    <i className="ti ti-activity" style={{ fontSize:12 }}></i>
                    {lv.label}
                    {a.sleepReport?.ahi && ` (${a.sleepReport.ahi})`}
                  </span>
                )}
              </div>

              {/* ประวัติผู้ป่วยแบบละเอียด */}
              <PatientHistory a={a} appointments={appointments} isHosp={isHosp} hospId={user.hospId} />

              {/* PDF print button for hospital */}
              {false && isHosp && a.sleepReport?.pdfDataUrl && (
                <div style={{ borderTop:`0.5px solid ${T.line}`, padding:"8px 16px", background:"#f0fdf4" }}>
                  <button onClick={()=>openPdfUrl(a.sleepReport.pdfDataUrl)}
                    style={{ display:"flex", alignItems:"center", gap:7, padding:"7px 14px", fontSize:14, fontWeight:700, borderRadius:9, background:"#dc2626", color:"white", border:"none", cursor:"pointer", fontFamily:FONT }}>
                    <i className="ti ti-printer" style={{ fontSize:14 }}></i>
                    Print PDF รายงาน — {a.sleepReport.pdfFileName}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Report View ───────────────────────────────────────────────────────────────
function exportDoctorExcel(doctorStats, period) {
  const header = ["แพทย์","ใบอนุญาต","จำนวน case","ประเภทนัด","รายชื่อผู้ป่วย"];
  const rows = [];
  doctorStats.forEach(ds=>{
    if(ds.cases.length===0) return;
    ds.cases.forEach((a,i)=>{
      rows.push([
        i===0?ds.doctor:"",
        i===0?ds.license:"",
        i===0?ds.cases.length:"",
        a.apptType==="cpap_trial"?"ทดลอง CPAP":"Sleep Test",
        a.name,
      ]);
    });
  });
  const lines=[header,...rows].map(r=>r.map(c=>{ const s=String(c??""); return s.includes(",")?`"${s}"`:s; }).join(","));
  const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`Doctor_Report_${period}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function exportPsgRevenueExcel(revenueRows, period) {
  const header = ["โรงพยาบาล","จำนวน case","ราคาต่อ case (บาท)","รายได้รวม (บาท)"];
  const lines=[header,...revenueRows].map(r=>r.map(c=>String(c??"")).join(","));
  const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`PSG_Revenue_${period}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function ReportView({ user, appointments, hospitals, techs, assignments={}, techRates={} }) {
  const now = new Date();
  const [year,  setYear]  = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [mode,  setMode]  = useState("month"); // "month" | "year"
  const [selHosp, setSelHosp] = useState(user.role==="hospital" ? user.hospId : "all");

  const TMF = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const TMS = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];

  const pfx = mode==="month"
    ? `${year}-${String(month+1).padStart(2,"0")}`
    : `${year}`;

  // Filter appointments
  const base = appointments.filter(a => {
    const inPeriod = a.date.startsWith(pfx);
    const inHosp   = selHosp==="all" || a.hospId===selHosp;
    return inPeriod && inHosp;
  });

  // Stats
  const sleepTests  = base.filter(a=>a.apptType==="sleep_test");
  const cpapTrials  = base.filter(a=>a.apptType==="cpap_trial");
  const cancelled   = base.filter(a=>a.status==="cancelled");
  const fullNight   = sleepTests.filter(a=>a.sleepTestType==="full_night");
  const splitNight  = sleepTests.filter(a=>a.sleepTestType==="split_night");
  const byJourney   = (key) => sleepTests.filter(a=>a.journeyStatus===key && a.status!=="cancelled");

  // PSG Revenue (Sleep Test only, not cancelled)
  const psgCases = base.filter(a=>a.apptType==="sleep_test"&&a.status!=="cancelled");
  const psgRevenue = psgCases.reduce((s,a)=>{
    const h=hospitals.find(x=>x.id===a.hospId);
    return s+(h?.psgPrice||5800);
  },0);

  // Doctor stats — groupby doctorName in sleepReport
  const doctorMap = {};
  base.filter(a=>a.sleepReport?.doctorName&&a.status!=="cancelled").forEach(a=>{
    const raw  = a.sleepReport.doctorName;
    const parts= raw.split(" ว. ");
    const name = parts[0].trim();
    const lic  = parts[1]?.trim()||"";
    const fee  = a.sleepReport?.readingFee || feeFor(a.sleepReport?.doctorName, a.paymentType);
    if(!doctorMap[name]) doctorMap[name]={ doctor:name, license:lic, cases:[], totalFee:0 };
    doctorMap[name].cases.push(a);
    doctorMap[name].totalFee += fee;
  });
  const doctorStats = Object.values(doctorMap).sort((a,b)=>b.cases.length-a.cases.length);

  // ── รอบตัดค่าอ่านผล 26-25 ─────────────────────────────────────────────────────
  // ค้าน billing period: ถ้าเลือก month=m, year=y → รอบ = 26/m-1/y ถึง 25/m/y
  const billStart = new Date(year, month-1, 26);
  const billEnd   = new Date(year, month,  25);
  const billLabel = `26/${String(month===0?12:month).padStart(2,"0")}/${(month===0?year-1:year)+543} – 25/${String(month+1).padStart(2,"0")}/${year+543}`;

  const billDoctorMap = {};
  appointments
    .filter(a=>a.sleepReport?.doctorName&&a.sleepReport?.reportDate&&a.status!=="cancelled")
    .forEach(a=>{
      const rDate = new Date(a.sleepReport.reportDate);
      if(rDate<billStart||rDate>billEnd) return;
      const raw  = a.sleepReport.doctorName;
      const name = raw.split(" ว. ")[0].trim();
      const fee  = a.sleepReport?.readingFee || feeFor(a.sleepReport?.doctorName, a.paymentType);
      if(!billDoctorMap[name]) billDoctorMap[name]={ doctor:name, cases:[], totalFee:0, fee1500:0, fee2000:0 };
      billDoctorMap[name].cases.push(a);
      billDoctorMap[name].totalFee += fee;
      if(fee===1500) billDoctorMap[name].fee1500++;
      else           billDoctorMap[name].fee2000++;
    });
  const billDoctorStats = Object.values(billDoctorMap).sort((a,b)=>b.totalFee-a.totalFee);

  // PSG Revenue by hospital (for export)
  const psgRevenueRows = hospitals.map(h=>{
    const cnt=psgCases.filter(a=>a.hospId===h.id).length;
    const price=h.psgPrice||5800;
    return [h.name, cnt, price, cnt*price];
  }).filter(r=>r[1]>0);

  // ── ยอดค่าบริการ Sleep Test แยกตาม รพ. ──────────────────────────────────────
  const hospRevenue = hospitals
    .filter(h=>!h.cpapOnly)
    .map(h=>{
      const cases = psgCases.filter(a=>a.hospId===h.id);
      const price  = h.psgPrice||5800;
      const total  = cases.length * price;
      return { ...h, cases:cases.length, price, total };
    })
    .filter(r=>r.cases>0)
    .sort((a,b)=>b.total-a.total);

  // ── ยอดค่าบริการ Sleep Tech แยกตามคน ─────────────────────────────────────────
  // assignments[dateKey] = [techId, ...]
  // ค้า Tech = จำนวนเวรที่ assigned × อัตราต่อ case
  const techRevenue = techs.map(t=>{
    // นับวันที่มีนัด Sleep Test ในช่วงเวลา และ tech ถูก assign วันนั้น
    const pfxStr = pfx;
    const workDates = Object.entries(assignments)
      .filter(([dk, ids])=> dk.startsWith(pfxStr) && ids.includes(t.id))
      .map(([dk])=>dk);

    // จำนวน case ใน workDates ที่มีนัด Sleep Test
    const workCases = workDates.reduce((sum,dk)=>{
      const cnt = psgCases.filter(a=>a.date===dk).length;
      return sum + cnt;
    },0);

    // ค่าตรวจของ Tech — ค้นจาก techRates ตาม hospital (ใช้ค่าเฉลี่ย)
    const rates = techRates[t.id] || {};
    const avgRate = Object.values(rates).length>0
      ? Math.round(Object.values(rates).reduce((s,v)=>s+v,0)/Object.values(rates).length)
      : (t.ratePerCase || 675);

    return { ...t, workDates:workDates.length, workCases, avgRate, total:workCases*avgRate };
  })
  .filter(r=>r.workCases>0)
  .sort((a,b)=>b.total-a.total);

  const periodLabel = mode==="month"
    ? `${["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][month]}_${year+543}`
    : `ปี${year+543}`;

  // CPAP sales
  const sales = base.filter(a=>a.cpapPurchase?.price>0 && a.status!=="cancelled");
  const totalRevenue   = sales.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0);
  const totalCommission= sales.reduce((s,a)=>s+(a.cpapPurchase?.price||0)*(a.cpapPurchase?.commissionRate??2)/100,0);

  // Per-hospital breakdown
  const hospList = user.role==="hospital"
    ? hospitals.filter(h=>h.id===user.hospId)
    : hospitals;

  // Monthly trend (for year mode)
  const monthlyData = Array.from({length:12},(_,mi)=>{
    const mp = `${year}-${String(mi+1).padStart(2,"0")}`;
    const mBase = appointments.filter(a=>a.date.startsWith(mp)&&(selHosp==="all"||a.hospId===selHosp));
    return {
      label: TMS[mi],
      total: mBase.filter(a=>a.status!=="cancelled").length,
      cancel: mBase.filter(a=>a.status==="cancelled").length,
      cpap: mBase.filter(a=>a.apptType==="cpap_trial"&&a.status!=="cancelled").length,
      revenue: mBase.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0),
    };
  });
  const maxTotal = Math.max(...monthlyData.map(m=>m.total),1);

  const prevPeriod = () => mode==="month" ? (month===0?( setMonth(11),setYear(y=>y-1)):setMonth(m=>m-1)) : setYear(y=>y-1);
  const nextPeriod = () => mode==="month" ? (month===11?(setMonth(0), setYear(y=>y+1)):setMonth(m=>m+1)) : setYear(y=>y+1);

  const StatCard = ({icon,label,value,sub,col,bg}) => (
    <div style={{ padding:"16px 18px",background:bg||T.surf,borderRadius:14,border:`0.5px solid ${T.line}`,display:"flex",flexDirection:"column",gap:5 }}>
      <div style={{ display:"flex",alignItems:"center",gap:8 }}>
        <div style={{ width:34,height:34,borderRadius:10,background:`${col}18`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
          <i className={`ti ${icon}`} style={{ fontSize:18,color:col }}></i>
        </div>
        <span style={{ fontSize:14,color:T.muted,fontWeight:500 }}>{label}</span>
      </div>
      <div style={{ fontSize:30,fontWeight:800,color:col,lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontSize:13,color:T.faint }}>{sub}</div>}
    </div>
  );

  return (
    <div style={{ flex:1,overflowY:"auto",minHeight:0,fontFamily:FONT }}>
      <div style={{ maxWidth:960,margin:"0 auto",padding:"20px 24px",display:"flex",flexDirection:"column",gap:20 }}>

        {/* ── Controls ── */}
        <div style={{ display:"flex",alignItems:"center",gap:12,flexWrap:"wrap" }}>
          {/* Mode toggle */}
          <div style={{ display:"flex",borderRadius:10,overflow:"hidden",border:`1px solid ${T.line}` }}>
            {["month","year"].map(m=>(
              <button key={m} onClick={()=>setMode(m)} style={{ padding:"8px 18px",fontSize:14,fontWeight:mode===m?700:400,background:mode===m?T.blue:"white",color:mode===m?"white":T.muted,border:"none",cursor:"pointer",fontFamily:FONT }}>
                {m==="month"?"รายเดือน":"รายปี"}
              </button>
            ))}
          </div>
          {/* Period nav */}
          <div style={{ display:"flex",alignItems:"center",gap:8 }}>
            <button onClick={prevPeriod} style={{ width:32,height:32,border:`1px solid ${T.line}`,borderRadius:8,background:T.card,color:T.muted,cursor:"pointer",fontSize:17,display:"flex",alignItems:"center",justifyContent:"center" }}>‹</button>
            <span style={{ fontSize:17,fontWeight:700,color:T.navy,minWidth:160,textAlign:"center" }}>
              {mode==="month" ? `${TMF[month]} ${year+543}` : `ปี ${year+543}`}
            </span>
            <button onClick={nextPeriod} style={{ width:32,height:32,border:`1px solid ${T.line}`,borderRadius:8,background:T.card,color:T.muted,cursor:"pointer",fontSize:17,display:"flex",alignItems:"center",justifyContent:"center" }}>›</button>
          </div>
          {/* Hospital filter — admin only */}
          {user.role==="admin" && (
            <select value={selHosp} onChange={e=>setSelHosp(e.target.value)}
              style={{ padding:"8px 13px",fontSize:14,border:`1px solid ${T.line}`,borderRadius:10,background:T.card,color:T.ink,fontFamily:FONT,flex:1,minWidth:180 }}>
              <option value="all">ทุก รพ.</option>
              {hospitals.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
        </div>

        {/* ── Summary cards — ซ่อน Sleep Test stats ถ้าเป็น Sales ── */}
        {user.role!=="sales" && (
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12 }}>
          <StatCard icon="ti-calendar" label="นัดทั้งหมด" value={base.length} sub={`${cancelled.length} ยกเลิก`} col={T.blue}/>
          <StatCard icon="ti-activity" label="Sleep Test" value={sleepTests.filter(a=>a.status!=="cancelled").length} sub={`FN ${fullNight.length} / SN ${splitNight.length}`} col="#7c3aed"/>
          <StatCard icon="ti-device-heart-monitor" label="ทดลอง CPAP" value={cpapTrials.filter(a=>a.status!=="cancelled").length} sub="" col="#059669"/>
          {user.role==="admin" && <StatCard icon="ti-currency-baht" label="รายได้ PSG" value={(psgRevenue/1000).toFixed(0)+"k"} sub={`${psgCases.length} case · ${(psgRevenue).toLocaleString()} ฿`} col="#b45309"/>}
          <StatCard icon="ti-x" label="ยกเลิก" value={cancelled.length} sub="" col={T.red}/>
        </div>
        )}

        {/* ── Sleep Test Journey breakdown — ไม่แสดงให้ Sales ── */}
        {user.role!=="sales" && (
        <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
          <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:14,display:"flex",alignItems:"center",gap:8 }}>
            <i className="ti ti-activity" style={{ fontSize:17,color:"#7c3aed" }}></i>
            สถานะ Sleep Test
          </div>
          <div style={{ display:"flex",flexWrap:"wrap",gap:10 }}>
            {[
              ["scheduled","รอตรวจ","#7c3aed","#dbeafe","ti-calendar-event"],
              ["tested","ตรวจแล้ว","#7c3aed","#ede9fe","ti-activity"],
              ["waiting_result","รอแพทย์อ่านผล","#d97706","#fef9c3","ti-clock"],
              ["result_ready","ผลออกแล้ว","#059669","#d1fae5","ti-file-check"],
              ["consulted","ฟังผลแล้ว","#166534","#dcfce7","ti-check-circle"],
            ].map(([key,lb,col,bg,ic])=>{
              const cnt = byJourney(key).length;
              return (
                <div key={key} style={{ flex:"1 1 130px",padding:"13px 15px",background:bg,borderRadius:12,border:`0.5px solid ${col}30` }}>
                  <i className={`ti ${ic}`} style={{ fontSize:18,color:col }}></i>
                  <div style={{ fontSize:26,fontWeight:800,color:col,marginTop:5,lineHeight:1 }}>{cnt}</div>
                  <div style={{ fontSize:13,color:col,opacity:.8,marginTop:3 }}>{lb}</div>
                </div>
              );
            })}
          </div>
        </div>
        )} {/* end non-sales Sleep Test sections */}

        {/* ── ยอดค่าบริการแยกตาม รพ. — Admin only ── */}
        {user.role==="admin" && hospRevenue.length>0 && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:4,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-building-hospital" style={{ fontSize:17,color:"#1e40af" }}></i>
              ยอดค่าบริการ Sleep Test แยกตาม รพ.
            </div>
            <div style={{ fontSize:14,color:T.muted,marginBottom:14 }}>
              รวม {hospRevenue.reduce((s,r)=>s+r.total,0).toLocaleString()} บาท จาก {hospRevenue.reduce((s,r)=>s+r.cases,0)} case
            </div>
            <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
              {hospRevenue.map((h,i)=>{
                const c = hc(h.id, hospitals);
                const maxTotal = hospRevenue[0].total;
                return (
                  <div key={h.id} style={{ padding:"12px 14px",borderRadius:12,background:c.bg,border:`0.5px solid ${c.dot}30` }}>
                    <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:6 }}>
                      <div style={{ width:28,height:28,borderRadius:8,background:"white",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:c.text }}>{i+1}</div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14,fontWeight:700,color:c.text }}>{h.name}</div>
                        <div style={{ fontSize:13,color:c.text,opacity:.7 }}>{h.cases} case × {h.price.toLocaleString()} บาท/case</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:17,fontWeight:800,color:c.text }}>{h.total.toLocaleString()}</div>
                        <div style={{ fontSize:12,color:c.text,opacity:.7 }}>บาท</div>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div style={{ height:4,borderRadius:2,background:"rgba(255,255,255,.5)" }}>
                      <div style={{ height:4,borderRadius:2,background:c.dot,width:`${Math.round(h.total/maxTotal*100)}%`,transition:"width .4s" }}/>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── ยอดค่าบริการแยกตาม Sleep Tech — Admin only ── */}
        {user.role==="admin" && techRevenue.length>0 && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:4,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-stethoscope" style={{ fontSize:17,color:"#7c3aed" }}></i>
              ยอดค่าบริการแยกตาม Sleep Tech
            </div>
            <div style={{ fontSize:14,color:T.muted,marginBottom:14 }}>
              รวม {techRevenue.reduce((s,r)=>s+r.total,0).toLocaleString()} บาท — คำนวณจากอัตราเฉลี่ยต่อ case
            </div>
            <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
              {techRevenue.map((t,i)=>{
                const c = TPOOL[i%TPOOL.length];
                const maxTotal = techRevenue[0].total;
                return (
                  <div key={t.id} style={{ padding:"12px 14px",borderRadius:12,background:c.bg,border:`0.5px solid ${c.dot}30` }}>
                    <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:6 }}>
                      {/* Avatar */}
                      <div style={{ width:36,height:36,borderRadius:10,background:c.dot,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:800,color:"white",flexShrink:0 }}>
                        {(t.nick||t.name||"?")[0]}
                      </div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14,fontWeight:700,color:c.text }}>{t.name}</div>
                        <div style={{ fontSize:13,color:c.text,opacity:.7 }}>
                          {t.workDates} วัน · {t.workCases} case · {t.avgRate.toLocaleString()} บาท/case
                        </div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:17,fontWeight:800,color:c.text }}>{t.total.toLocaleString()}</div>
                        <div style={{ fontSize:12,color:c.text,opacity:.7 }}>บาท</div>
                      </div>
                    </div>
                    <div style={{ height:4,borderRadius:2,background:"rgba(255,255,255,.5)" }}>
                      <div style={{ height:4,borderRadius:2,background:c.dot,width:`${Math.round(t.total/maxTotal*100)}%`,transition:"width .4s" }}/>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Full Night vs Split Night — ไม่แสดงให้ Sales ── */}
        {user.role!=="sales" && sleepTests.filter(a=>a.status!=="cancelled").length>0 && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:14,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-moon" style={{ fontSize:17,color:"#1e40af" }}></i>
              Full Night vs Split Night
            </div>
            <div style={{ display:"flex",gap:12 }}>
              {[["full_night","Full Night","#1e40af","#dbeafe","ti-moon"],["split_night","Split Night","#5b21b6","#ede9fe","ti-moon-stars"]].map(([key,lb,col,bg,ic])=>{
                const cnt = sleepTests.filter(a=>a.sleepTestType===key&&a.status!=="cancelled").length;
                const total = sleepTests.filter(a=>a.status!=="cancelled").length;
                const pct = total>0?Math.round(cnt/total*100):0;
                return (
                  <div key={key} style={{ flex:1,padding:"16px",background:bg,borderRadius:12,border:`0.5px solid ${col}30` }}>
                    <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:8 }}>
                      <i className={`ti ${ic}`} style={{ fontSize:20,color:col }}></i>
                      <span style={{ fontSize:14,fontWeight:700,color:col }}>{lb}</span>
                    </div>
                    <div style={{ fontSize:36,fontWeight:800,color:col,lineHeight:1 }}>{cnt}</div>
                    <div style={{ fontSize:14,color:col,opacity:.7,marginTop:4 }}>{pct}% ของ Sleep Test ทั้งหมด</div>
                    <div style={{ height:6,borderRadius:10,background:`${col}20`,overflow:"hidden",marginTop:10 }}>
                      <div style={{ width:`${pct}%`,height:"100%",background:col,borderRadius:10,transition:"width .5s" }}/>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── CPAP Sales ── */}
        {/* ── สรุปการขาย CPAP — Admin + Sales ── */}
        {(user.role==="admin"||user.role==="sales") && sales.length>0 && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:14,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-shopping-cart" style={{ fontSize:17,color:"#059669" }}></i>
              สรุปการขาย CPAP
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,marginBottom:16 }}>
              <div style={{ padding:"14px",background:"#d1fae5",borderRadius:12 }}>
                <div style={{ fontSize:13,color:"#059669",fontWeight:600 }}>ยอดขายรวม</div>
                <div style={{ fontSize:24,fontWeight:800,color:"#059669",marginTop:4 }}>{totalRevenue.toLocaleString()} ฿</div>
                <div style={{ fontSize:12,color:"#059669",opacity:.7 }}>{sales.length} เครื่อง</div>
              </div>
              {/* ค่าคอม — Admin เท่านั้น */}
              {user.role==="admin" && (
                <div style={{ padding:"14px",background:"#ede9fe",borderRadius:12 }}>
                  <div style={{ fontSize:13,color:"#7c3aed",fontWeight:600 }}>ค่าคอมรวม (Admin)</div>
                  <div style={{ fontSize:24,fontWeight:800,color:"#7c3aed",marginTop:4 }}>{Math.round(totalCommission).toLocaleString()} ฿</div>
                  <div style={{ fontSize:12,color:"#7c3aed",opacity:.7 }}>เฉลี่ย {sales.length>0?(totalRevenue/sales.length/1000).toFixed(0)+"k":0} ต่อเครื่อง</div>
                </div>
              )}
            </div>
            {/* Sale list */}
            <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
              {sales.map(a=>{
                const h=hospitals.find(x=>x.id===a.hospId);
                const p=a.cpapPurchase;
                const com=Math.round((p?.price||0)*(p?.commissionRate??2)/100);
                return (
                  <div key={a.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"11px 14px",background:T.surf,borderRadius:11,border:`0.5px solid ${T.line}` }}>
                    <div style={{ flex:1,minWidth:0 }}>
                      <div style={{ fontSize:14,fontWeight:600,color:T.navy }}>{a.name}</div>
                      <div style={{ fontSize:13,color:T.faint }}>HN {a.hn} · {h?.name} · {p?.purchaseDate||a.date}</div>
                      <div style={{ fontSize:13,color:"#7c3aed",marginTop:2 }}>{p?.model}</div>
                    </div>
                    <div style={{ textAlign:"right",flexShrink:0 }}>
                      <div style={{ fontSize:16,fontWeight:800,color:"#059669" }}>{(p?.price||0).toLocaleString()} ฿</div>
                      {/* ค่าคอม + ชื่อ Sales — Admin เท่านั้น */}
                      {user.role==="admin" && <>
                        <div style={{ fontSize:13,color:"#7c3aed" }}>คอม {com.toLocaleString()} ฿</div>
                        {p?.salesPerson && <div style={{ fontSize:12,color:T.faint }}>Sales: {p.salesPerson}</div>}
                      </>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Yearly bar chart ── */}
        {mode==="year" && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:16 }}>แนวโน้มรายเดือน ปี {year+543}</div>
            <div style={{ display:"flex",alignItems:"flex-end",gap:6,height:130,paddingBottom:24,position:"relative" }}>
              {monthlyData.map((m,i)=>{
                const h = Math.round((m.total/maxTotal)*100);
                const isNow = i===now.getMonth()&&year===now.getFullYear();
                return (
                  <div key={i} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4 }}>
                    {m.total>0&&<div style={{ fontSize:12,color:T.muted,fontWeight:600 }}>{m.total}</div>}
                    <div style={{ width:"100%",height:`${Math.max(h,2)}%`,background:isNow?T.blue:"#bfdbfe",borderRadius:"4px 4px 0 0",minHeight:3,transition:"height .3s",position:"relative" }}>
                      {m.cancel>0&&<div style={{ position:"absolute",bottom:0,left:0,right:0,height:`${Math.round(m.cancel/(m.total||1)*100)}%`,background:"#fca5a5",borderRadius:"0 0 4px 4px" }}/>}
                    </div>
                    <div style={{ fontSize:11,color:isNow?T.blue:T.faint,fontWeight:isNow?700:400,position:"absolute",bottom:0 }}>{m.label}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ display:"flex",gap:14,marginTop:8 }}>
              {[["#bfdbfe","นัดหมาย"],["#fca5a5","ยกเลิก"]].map(([col,lb])=>(
                <div key={lb} style={{ display:"flex",alignItems:"center",gap:5,fontSize:13,color:T.muted }}>
                  <div style={{ width:12,height:8,borderRadius:3,background:col }}/>
                  {lb}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Per-hospital table ── */}
        {user.role==="admin" && selHosp==="all" && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:14,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-building-hospital" style={{ fontSize:17,color:T.blue }}></i>
              แยกตาม รพ.
            </div>
            <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
              {hospitals.map(h=>{
                const ha = base.filter(a=>a.hospId===h.id);
                const hST = ha.filter(a=>a.apptType==="sleep_test"&&a.status!=="cancelled").length;
                const hCX = ha.filter(a=>a.status==="cancelled").length;
                const hCP = ha.filter(a=>a.apptType==="cpap_trial"&&a.status!=="cancelled").length;
                const hRev= ha.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0);
                if(ha.length===0) return null;
                const c = hc(h.id,hospitals);
                return (
                  <div key={h.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"11px 14px",background:T.surf,borderRadius:11,border:`0.5px solid ${T.line}` }}>
                    <div style={{ width:10,height:10,borderRadius:"50%",background:c.dot,flexShrink:0 }}/>
                    <div style={{ flex:1,fontSize:14,fontWeight:600,color:T.ink }}>{h.name}</div>
                    <div style={{ display:"flex",gap:16 }}>
                      {[["Sleep Test",hST,"#7c3aed"],["ยกเลิก",hCX,T.red],["CPAP",hCP,"#059669"],["ยอดขาย",hRev>0?hRev.toLocaleString()+"฿":"—","#059669"]].map(([lb,val,col])=>(
                        <div key={lb} style={{ textAlign:"center",minWidth:50 }}>
                          <div style={{ fontSize:15,fontWeight:700,color:col }}>{val}</div>
                          <div style={{ fontSize:12,color:T.faint }}>{lb}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── PSG Revenue breakdown ── (Admin only) */}
        {user.role==="admin" && psgCases.length>0 && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px" }}>
            <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:14,display:"flex",alignItems:"center",gap:8 }}>
              <i className="ti ti-currency-baht" style={{ fontSize:17,color:"#b45309" }}></i>
              รายได้ค่าตรวจ PSG
              <button onClick={()=>exportPsgRevenueExcel(psgRevenueRows, periodLabel)}
                style={{ marginLeft:"auto",padding:"6px 13px",fontSize:14,fontWeight:700,borderRadius:9,background:"#059669",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6 }}>
                <i className="ti ti-file-spreadsheet" style={{ fontSize:14 }}></i>Export Excel
              </button>
            </div>
            {/* Revenue summary */}
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16 }}>
              <div style={{ padding:"14px",background:"#fef9c3",borderRadius:12,border:"0.5px solid #fde68a" }}>
                <div style={{ fontSize:13,color:"#92400e",fontWeight:600 }}>รายได้ PSG รวม</div>
                <div style={{ fontSize:28,fontWeight:800,color:"#92400e",marginTop:4,lineHeight:1 }}>{psgRevenue.toLocaleString()}</div>
                <div style={{ fontSize:13,color:"#92400e",opacity:.7,marginTop:3 }}>บาท ({psgCases.length} case)</div>
              </div>
              <div style={{ padding:"14px",background:"#eff6ff",borderRadius:12,border:"0.5px solid #bfdbfe" }}>
                <div style={{ fontSize:13,color:"#1e40af",fontWeight:600 }}>เฉลี่ยต่อ case</div>
                <div style={{ fontSize:28,fontWeight:800,color:"#1e40af",marginTop:4,lineHeight:1 }}>
                  {psgCases.length>0?(psgRevenue/psgCases.length).toLocaleString(undefined,{maximumFractionDigits:0}):"—"}
                </div>
                <div style={{ fontSize:13,color:"#1e40af",opacity:.7,marginTop:3 }}>บาท/case</div>
              </div>
            </div>
            {/* Per hospital */}
            <div style={{ display:"flex",flexDirection:"column",gap:7 }}>
              {hospitals.map(h=>{
                const cnt=psgCases.filter(a=>a.hospId===h.id).length;
                if(!cnt) return null;
                const price=h.psgPrice||5800;
                const rev=cnt*price;
                const c=hc(h.id,hospitals);
                const pct=Math.round(rev/psgRevenue*100);
                return (
                  <div key={h.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"11px 14px",background:T.surf,borderRadius:11,border:`0.5px solid ${T.line}` }}>
                    <span style={{ width:10,height:10,borderRadius:"50%",background:c.dot,flexShrink:0 }}/>
                    <div style={{ flex:1,minWidth:0 }}>
                      <div style={{ fontSize:14,fontWeight:600,color:T.ink }}>{h.name}</div>
                      <div style={{ fontSize:12,color:T.faint }}>{cnt} case × {price.toLocaleString()} บาท</div>
                      <div style={{ marginTop:5,height:5,borderRadius:10,background:"#e2e8f0",overflow:"hidden" }}>
                        <div style={{ width:`${pct}%`,height:"100%",background:"#b45309",borderRadius:10,transition:"width .4s" }}/>
                      </div>
                    </div>
                    <div style={{ textAlign:"right",flexShrink:0 }}>
                      <div style={{ fontSize:16,fontWeight:800,color:"#92400e" }}>{rev.toLocaleString()} ฿</div>
                      <div style={{ fontSize:12,color:T.faint }}>{pct}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Doctor stats + Billing period 26-25 ── (Admin only) */}
        {user.role==="admin" && (
          <div style={{ background:T.card,borderRadius:16,border:`0.5px solid ${T.line}`,padding:"18px 20px",display:"flex",flexDirection:"column",gap:16 }}>

            {/* ── รอบตัดค่าอ่านผล 26-25 ── */}
            <div>
              <div style={{ fontSize:15,fontWeight:700,color:T.navy,marginBottom:4,display:"flex",alignItems:"center",gap:8 }}>
                <i className="ti ti-calendar-due" style={{ fontSize:17,color:"#059669" }}></i>
                ค่าอ่านผลรอบตัดบัญชี 26-25
                {billDoctorStats.length>0 && (
                  <button onClick={()=>exportDoctorExcel(billDoctorStats, billLabel)}
                    style={{ marginLeft:"auto",padding:"6px 13px",fontSize:14,fontWeight:700,borderRadius:9,background:"#059669",color:"white",border:"none",cursor:"pointer",fontFamily:FONT,display:"flex",alignItems:"center",gap:6 }}>
                    <i className="ti ti-file-spreadsheet" style={{ fontSize:14 }}></i>Export Excel
                  </button>
                )}
              </div>
              <div style={{ fontSize:13,color:T.muted,marginBottom:12,padding:"6px 10px",background:"#f0fdf4",borderRadius:8,display:"inline-block" }}>
                รอบ: {billLabel}
              </div>
              {billDoctorStats.length===0 ? (
                <div style={{ textAlign:"center",padding:16,color:T.faint,fontSize:14 }}>ยังไม่มีข้อมูลในรอบนี้</div>
              ) : (
                <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
                  {billDoctorStats.map(ds=>(
                    <div key={ds.doctor} style={{ padding:"13px 16px",background:T.surf,borderRadius:12,border:`0.5px solid ${T.line}` }}>
                      <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:8 }}>
                        <div style={{ width:40,height:40,borderRadius:"50%",background:"#d1fae5",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                          <i className="ti ti-stethoscope" style={{ fontSize:18,color:"#059669" }}></i>
                        </div>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:14,fontWeight:700,color:T.navy }}>{ds.doctor}</div>
                          <div style={{ fontSize:13,color:T.faint }}>{ds.cases.length} case รวม</div>
                        </div>
                        <div style={{ textAlign:"right" }}>
                          <div style={{ fontSize:18,fontWeight:800,color:"#059669" }}>{ds.totalFee.toLocaleString()}</div>
                          <div style={{ fontSize:12,color:T.faint }}>บาท</div>
                        </div>
                      </div>
                      {/* Fee breakdown */}
                      <div style={{ display:"flex",gap:8 }}>
                        {ds.fee1500>0 && (
                          <div style={{ flex:1,padding:"6px 10px",background:"#dbeafe",borderRadius:8,textAlign:"center" }}>
                            <div style={{ fontSize:13,fontWeight:700,color:"#1e40af" }}>ปสค./กรม: {ds.fee1500} case</div>
                            <div style={{ fontSize:13,color:"#1e40af" }}>{(ds.fee1500*1500).toLocaleString()} ฿</div>
                          </div>
                        )}
                        {ds.fee2000>0 && (
                          <div style={{ flex:1,padding:"6px 10px",background:"#dcfce7",borderRadius:8,textAlign:"center" }}>
                            <div style={{ fontSize:13,fontWeight:700,color:"#166534" }}>เงินสด/รวิส.: {ds.fee2000} case</div>
                            <div style={{ fontSize:13,color:"#166534" }}>{(ds.fee2000*2000).toLocaleString()} ฿</div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {/* Grand total */}
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",background:"#f0fdf4",borderRadius:11,border:"1.5px solid #86efac" }}>
                    <div>
                      <div style={{ fontSize:14,fontWeight:700,color:"#166534" }}>รวมค่าอ่านผลรอบนี้</div>
                      <div style={{ fontSize:13,color:"#166534",opacity:.7 }}>{billDoctorStats.reduce((s,d)=>s+d.cases.length,0)} case ทุกแพทย์</div>
                    </div>
                    <div style={{ fontSize:22,fontWeight:800,color:"#059669" }}>{billDoctorStats.reduce((s,d)=>s+d.totalFee,0).toLocaleString()} ฿</div>
                  </div>
                </div>
              )}
            </div>

            {/* ── สถิติแพทย์รวม (ตามช่วงที่เลือก) ── */}
            <div style={{ borderTop:`0.5px solid ${T.line}`,paddingTop:16 }}>
              <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:10,display:"flex",alignItems:"center",gap:7 }}>
                <i className="ti ti-stethoscope" style={{ fontSize:16,color:"#7c3aed" }}></i>
                สถิติแพทย์อ่านผล (ช่วง{mode==="month"?TMF[month]:`ปี ${year+543}`})
              </div>
              {doctorStats.length===0 ? (
                <div style={{ textAlign:"center",padding:16,color:T.faint,fontSize:14 }}>กรอก Sleep Report และเลือกชื่อแพทย์</div>
              ) : (
                <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
                  {doctorStats.map((ds,i)=>(
                    <div key={ds.doctor} style={{ display:"flex",alignItems:"center",gap:10,padding:"10px 14px",background:T.surf,borderRadius:10,border:`0.5px solid ${T.line}` }}>
                      <div style={{ width:28,height:28,borderRadius:8,background:"#ede9fe",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:"#7c3aed",flexShrink:0 }}>{i+1}</div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14,fontWeight:700,color:T.navy }}>{ds.doctor}</div>
                        {ds.license && <div style={{ fontSize:12,color:T.faint }}>ว. {ds.license}</div>}
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:16,fontWeight:800,color:"#7c3aed" }}>{ds.cases.length} case</div>
                        <div style={{ fontSize:12,color:T.faint }}>{ds.totalFee.toLocaleString()} ฿</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

// ── Admin Dashboard ───────────────────────────────────────────────────────────
function AdminDashboard({ user, appointments, hospitals, techs, assignments, techRates={}, onNavigate }) {
  const todayStr = new Date().toISOString().split("T")[0];
  const now      = new Date();
  const mo       = now.getMonth(), yr = now.getFullYear();
  const pfx      = `${yr}-${String(mo+1).padStart(2,"0")}`;

  // ── Today ──
  const todayAppts = appointments.filter(a=>a.date===todayStr&&a.status!=="cancelled");

  // ── Pending reports ──
  const pendingReport = appointments.filter(a=>
    a.apptType==="sleep_test"&&a.status!=="cancelled"&&
    (a.journeyStatus==="result_ready"||a.journeyStatus==="tested")&&
    !a.sleepReport?.ahiLevel
  );

  // ── CPAP ──
  const getStatus = a => {
    const dec=a.cpapDecision||"";
    if(["purchased_after_trial","purchase_direct"].includes(dec)) return "purchased";
    if(dec==="purchase_other") return "bought_other";
    if(dec==="trial_force") return "trialing";
    if(dec==="waiting_force") return "waiting";
    if(dec==="finished_trial") return "waiting_buy";
    const t=(a.cpapTrials||[]).filter(x=>x.model&&x.model!=="(รอกรอกรุ่น)");
    if(dec==="trial"||t.length>0) return "trialing";
    return "waiting";
  };
  // ป้องกัน duplicate เช่นเดียวกับ SalesPatientView
  const _hnWithCpapTrial = new Set(
    appointments.filter(a=>a.status!=="cancelled"&&a.apptType==="cpap_trial").map(a=>a.hn)
  );
  const cpapPool = appointments.filter(a=>
    a.status!=="cancelled" &&
    (a.apptType==="cpap_trial" ||
     (a.apptType==="sleep_test" && a.journeyStatus==="consulted" && !_hnWithCpapTrial.has(a.hn)))
  );
  const cpapWaiting    = cpapPool.filter(a=>getStatus(a)==="waiting");
  const cpapTrialing   = cpapPool.filter(a=>getStatus(a)==="trialing");
  const cpapWaitingBuy = cpapPool.filter(a=>getStatus(a)==="waiting_buy");
  const cpapPurchased  = cpapPool.filter(a=>getStatus(a)==="purchased"&&a.date?.startsWith(pfx));
  const cpapRevenue    = cpapPurchased.reduce((s,a)=>s+(a.cpapPurchase?.price||0),0);

  // ── Alerts ──
  const alerts = [];
  hospitals.forEach(h=>{
    if(!h.contractEnd) return;
    const d=Math.ceil((new Date(h.contractEnd)-now)/86400000);
    if(d<=60) alerts.push({ type:d<0?"danger":"warning", icon:"ti-file-alert", text:`${h.name} — สัญญา${d<0?"หมดแล้ว":`หมดใน ${d} วัน`}` });
  });
  if(pendingReport.length>0) alerts.push({ type:"info", icon:"ti-stethoscope", text:`${pendingReport.length} case รอกรอก Sleep Report` });
  cpapTrialing.forEach(a=>{
    const t=(a.cpapTrials||[]).find(x=>x.trialDate);
    if(!t) return;
    const days=Math.ceil((now-new Date(t.trialDate))/86400000);
    if(days>=14) alerts.push({ type:"warning", icon:"ti-device-heart-monitor", text:`${a.name} — ทดลอง CPAP ${days} วัน` });
  });

  // ── Today's tech ──
  const todayTechs = (assignments[todayStr]||[]).map(id=>techs.find(t=>t.id===id)).filter(Boolean);

  // ── Hospital slots today ──
  const hospSlots = hospitals.filter(h=>!h.cpapOnly).map(h=>{
    const cnt = todayAppts.filter(a=>a.hospId===h.id).length;
    const cap = h.cap||2;
    return { ...h, cnt, cap, full:cnt>=cap };
  }).filter(h=>h.cap>0);

  // ── Doctor billing this cycle (26 prev to 25 this month) ──
  const billStart = new Date(yr, mo-1, 26);
  const billEnd   = new Date(yr, mo, 25);
  const billMap = {};
  appointments.filter(a=>a.sleepReport?.doctorName&&a.sleepReport?.reportDate&&a.status!=="cancelled").forEach(a=>{
    const rDate=new Date(a.sleepReport.reportDate);
    if(rDate<billStart||rDate>billEnd) return;
    const name=a.sleepReport.doctorName.split(" ว. ")[0].trim();
    const fee=a.sleepReport?.readingFee||feeFor(a.sleepReport?.doctorName, a.paymentType);
    if(!billMap[name]) billMap[name]={name,cases:0,totalFee:0};
    billMap[name].cases++; billMap[name].totalFee+=fee;
  });
  const billDocs = Object.values(billMap).sort((a,b)=>b.totalFee-a.totalFee).slice(0,3);

  const Stat = ({icon,label,value,sub,col,onClick}) => (
    <div onClick={onClick} style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px",cursor:onClick?"pointer":"default" }}>
      <div style={{ fontSize:14,color:T.muted,marginBottom:6,display:"flex",alignItems:"center",gap:6 }}>
        <i className={`ti ${icon}`} style={{ fontSize:15,color:col }}></i>{label}
      </div>
      <div style={{ fontSize:28,fontWeight:800,color:col,lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontSize:13,color:T.faint,marginTop:4 }}>{sub}</div>}
    </div>
  );

  return (
    <div style={{ flex:1,overflowY:"auto",minHeight:0,padding:20,background:T.bg }}>
    <div style={{ display:"flex",flexDirection:"column",gap:14,background:"linear-gradient(160deg,#7c4a9e,#6d3a92)",borderRadius:18,padding:16,boxShadow:"0 18px 40px -18px rgba(76,29,149,.55)" }}>

      {/* ── Row 1: Metric cards ── */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12 }}>
        <Stat icon="ti-calendar" label="นัดวันนี้" value={todayAppts.length} sub={`ใน ${[...new Set(todayAppts.map(a=>a.hospId))].length} รพ.`} col={T.blue} onClick={()=>onNavigate("summary")}/>
        <Stat icon="ti-file-alert" label="รอกรอก Report" value={pendingReport.length} sub="ผลออกแล้ว ยังไม่มีแพทย์อ่าน" col={pendingReport.length>0?"#d97706":"#059669"} onClick={()=>onNavigate("summary")}/>
        <Stat icon="ti-device-heart-monitor" label="CPAP กำลังทดลอง" value={cpapTrialing.length} sub={`รอซื้อ ${cpapWaitingBuy.length} ราย`} col="#7c3aed" onClick={()=>onNavigate("cpapsales")}/>
        <Stat icon="ti-currency-baht" label="CPAP ขายเดือนนี้" value={cpapPurchased.length} sub={cpapRevenue>0?`${cpapRevenue.toLocaleString()} ฿`:"ยังไม่มี"} col="#059669" onClick={()=>onNavigate("cpapsales")}/>
      </div>

      {/* ── Row 2: Alerts + Hospital slots ── */}
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>

        {/* Alerts */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px" }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:10,...R,gap:7 }}>
            <i className="ti ti-alert-triangle" style={{ fontSize:16,color:"#d97706" }}></i>แจ้งเตือน
          </div>
          {alerts.length===0 ? (
            <div style={{ fontSize:14,color:T.faint,padding:"10px 0",...R,gap:6 }}>
              <i className="ti ti-check-circle" style={{ fontSize:15,color:"#059669" }}></i>ไม่มีการแจ้งเตือน
            </div>
          ) : alerts.map((al,i)=>(
            <div key={i} style={{ display:"flex",alignItems:"center",gap:8,padding:"7px 10px",marginBottom:6,background:al.type==="danger"?"#fef2f2":al.type==="warning"?"#fef9c3":"#dbeafe",borderRadius:9 }}>
              <i className={`ti ${al.icon}`} style={{ fontSize:14,color:al.type==="danger"?T.red:al.type==="warning"?"#d97706":T.blue,flexShrink:0 }}></i>
              <span style={{ fontSize:13,fontWeight:600,color:al.type==="danger"?T.red:al.type==="warning"?"#92400e":"#1e40af" }}>{al.text}</span>
            </div>
          ))}
        </div>

        {/* Hospital slots today */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px" }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:10,...R,gap:7 }}>
            <i className="ti ti-building-hospital" style={{ fontSize:16,color:T.blue }}></i>Slot วันนี้
          </div>
          <div style={{ display:"flex",flexDirection:"column",gap:7 }}>
            {hospSlots.slice(0,6).map(h=>(
              <div key={h.id} style={{ display:"flex",alignItems:"center",gap:10 }}>
                <span style={{ fontSize:14,flex:1,color:T.ink }}>{h.name}</span>
                <div style={{ display:"flex",gap:3 }}>
                  {Array.from({length:h.cap},(_,i)=>(
                    <div key={i} style={{ width:10,height:10,borderRadius:3,background:i<h.cnt?T.blue:"#e2e8f0" }}/>
                  ))}
                </div>
                <span style={{ fontSize:13,fontWeight:600,color:h.full?T.red:h.cnt>0?"#059669":T.faint,minWidth:40,textAlign:"right" }}>
                  {h.cnt}/{h.cap} {h.full?"เต็ม":h.cnt>0?"":"ว่าง"}
                </span>
              </div>
            ))}
            {hospSlots.length===0 && <div style={{ fontSize:14,color:T.faint }}>ไม่มีนัดวันนี้</div>}
          </div>
        </div>
      </div>

      {/* ── Row 3: CPAP Pipeline ── */}
      <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px" }}>
        <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:12,...R,gap:7 }}>
          <i className="ti ti-device-heart-monitor" style={{ fontSize:16,color:"#7c3aed" }}></i>CPAP Pipeline
          <button onClick={()=>onNavigate("cpapsales")} style={{ marginLeft:"auto",fontSize:13,padding:"4px 12px",borderRadius:8,border:`0.5px solid ${T.line}`,background:T.surf,color:T.muted,cursor:"pointer" }}>ดูทั้งหมด →</button>
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10 }}>
          {[
            {label:"รอทดลอง",count:cpapWaiting.length,color:"#d97706",bg:"#fef9c3"},
            {label:"กำลังทดลอง",count:cpapTrialing.length,color:"#7c3aed",bg:"#ede9fe"},
            {label:"รอซื้อเครื่อง",count:cpapWaitingBuy.length,color:"#1e40af",bg:"#dbeafe"},
            {label:"ซื้อแล้ว (เดือนนี้)",count:cpapPurchased.length,color:"#059669",bg:"#d1fae5"},
          ].map(s=>(
            <div key={s.label} style={{ background:s.bg,borderRadius:12,padding:"12px 14px",borderTop:`3px solid ${s.color}` }}>
              <div style={{ fontSize:13,color:s.color,marginBottom:4,fontWeight:600 }}>{s.label}</div>
              <div style={{ fontSize:30,fontWeight:800,color:s.color,lineHeight:1 }}>{s.count}</div>
              <div style={{ fontSize:12,color:s.color,opacity:.7,marginTop:3 }}>ราย</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Row 4: Tech today + Doctor billing ── */}
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>

        {/* Tech today */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px" }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:10,...R,gap:7 }}>
            <i className="ti ti-stethoscope" style={{ fontSize:16,color:"#7c3aed" }}></i>Sleep Tech วันนี้
            <button onClick={()=>onNavigate("schedule")} style={{ marginLeft:"auto",fontSize:13,padding:"4px 12px",borderRadius:8,border:`0.5px solid ${T.line}`,background:T.surf,color:T.muted,cursor:"pointer" }}>ดูตาราง →</button>
          </div>
          {todayTechs.length===0 ? (
            <div style={{ fontSize:14,color:T.faint }}>ยังไม่ assign Tech วันนี้</div>
          ) : todayTechs.map((t,i)=>{
            const c=TPOOL[i%TPOOL.length];
            return (
              <div key={t.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 10px",background:c.bg,borderRadius:10,marginBottom:6 }}>
                <div style={{ width:32,height:32,borderRadius:"50%",background:c.dot,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:800,color:"white",flexShrink:0 }}>
                  {(t.nick||t.name||"?")[0]}
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:14,fontWeight:700,color:c.text }}>{t.name}</div>
                  <div style={{ fontSize:12,color:c.text,opacity:.7 }}>{t.nick||""}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Doctor billing */}
        <div style={{ background:T.card,border:`0.5px solid ${T.line}`,borderRadius:14,padding:"14px 16px" }}>
          <div style={{ fontSize:14,fontWeight:700,color:T.navy,marginBottom:10,...R,gap:7 }}>
            <i className="ti ti-report-medical" style={{ fontSize:16,color:"#059669" }}></i>แพทย์อ่านผล (รอบ 26-25)
            <button onClick={()=>onNavigate("report")} style={{ marginLeft:"auto",fontSize:13,padding:"4px 12px",borderRadius:8,border:`0.5px solid ${T.line}`,background:T.surf,color:T.muted,cursor:"pointer" }}>รายงาน →</button>
          </div>
          {billDocs.length===0 ? (
            <div style={{ fontSize:14,color:T.faint }}>ยังไม่มีข้อมูลรอบนี้</div>
          ) : billDocs.map((d,i)=>(
            <div key={d.name} style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8 }}>
              <div style={{ width:28,height:28,borderRadius:8,background:"#d1fae5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:"#059669",flexShrink:0 }}>{i+1}</div>
              <div style={{ flex:1 }}><div style={{ fontSize:14,fontWeight:600,color:T.navy }}>{d.name}</div><div style={{ fontSize:12,color:T.faint }}>{d.cases} case</div></div>
              <div style={{ fontSize:14,fontWeight:800,color:"#059669" }}>{d.totalFee.toLocaleString()} ฿</div>
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  );
}

// ── CpapInfoPage — หน้าเต็มเงื่อนไข CPAP (แสดงใน sidebar tab) ─────────────
function CpapInfoPage() {
  const [section, setSection] = useState("eligibility");
  const tabs = [
    { id:"eligibility", label:"เงื่อนไขผู้ป่วย",   icon:"ti-user-check"           },
    { id:"rates",       label:"อัตราการเบิกจ่าย", icon:"ti-currency-baht"        },
    { id:"device",      label:"คุณสมบัติเครื่อง",  icon:"ti-device-heart-monitor" },
    { id:"warranty",    label:"การรับประกัน",       icon:"ti-shield-check"         },
  ];
  return (
    <div style={{flex:1,overflowY:"auto",minHeight:0,padding:"20px 28px",fontFamily:FONT,background:T.bg}}>

      {/* Hero */}
      <div style={{background:"linear-gradient(135deg,#0c1445,#7c3aed)",borderRadius:16,padding:"20px 24px",marginBottom:20,display:"flex",alignItems:"center",gap:16}}>
        <div style={{width:52,height:52,borderRadius:14,background:"rgba(255,255,255,.15)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          <i className="ti ti-file-certificate" style={{fontSize:26,color:"white"}}></i>
        </div>
        <div>
          <div style={{fontSize:17,fontWeight:800,color:"white"}}>หลักเกณฑ์การเบิกจ่าย CPAP — ประกันสังคม</div>
          <div style={{fontSize:14,color:"rgba(255,255,255,.65)",marginTop:4}}>
            ประกาศคณะกรรมการการแพทย์ตามพระราชบัญญัติประกันสังคม
            ลงวันที่ ๑๖ มิถุนายน พ.ศ. ๒๕๖๙ • นายสุรเดช วลีอิทธิกุล
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{display:"flex",gap:8,marginBottom:18}}>
        {tabs.map(t=>{
          const on = section===t.id;
          return (
            <button key={t.id} onClick={()=>setSection(t.id)}
              style={{display:"flex",alignItems:"center",gap:7,padding:"9px 18px",fontSize:14,fontWeight:on?700:500,borderRadius:10,border:on?"2px solid #7c3aed":"1px solid #e2e8f0",background:on?"#ede9fe":"white",color:on?"#7c3aed":T.muted,cursor:"pointer",fontFamily:FONT,transition:"all .12s"}}>
              <i className={`ti ${t.icon}`} style={{fontSize:16}}></i>{t.label}
            </button>
          );
        })}
      </div>

      {/* ── Tab 1 ── */}
      {section==="eligibility" && (
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{padding:"12px 16px",background:"#ede9fe",borderRadius:12,border:"1px solid #a78bfa",fontSize:14,color:"#5b21b6",lineHeight:1.7}}>
            <i className="ti ti-info-circle" style={{marginRight:8,fontSize:15}}></i>
            ผู้ป่วยต้องผ่าน <strong>เงื่อนไขข้อใดข้อหนึ่ง</strong> และผ่านการทดลองใช้เครื่อง PAP เฉลี่ยอย่างน้อย
            <strong> 4 ชั่วโมง/คืน เป็นระยะเวลา ≥ 1–2 สัปดาห์</strong> (เครื่องแรก) หรือ ≥ 4 สัปดาห์ (เครื่องถัดไป)
          </div>

          {[
            {no:"๑", color:"#7c3aed", bg:"#ede9fe", border:"#a78bfa",
              title:"Severe OSA", badge:"AHI ≥ 30 ครั้ง/ชม.",
              desc:"มีระดับความรุนแรงของโรคหยุดหายใจขณะหลับจากการอุดกั้นระดับมาก (AHI ≥ 30 ครั้ง/ชม.)"},
            {no:"๒", color:"#dc2626", bg:"#fee2e2", border:"#fca5a5",
              title:"Moderate OSA + โรคร่วม", badge:"AHI 15–29 ครั้ง/ชม.",
              desc:"ระดับปานกลาง (AHI 15–29 ครั้ง/ชม.) ร่วมกับโรคใดโรคหนึ่ง:",
              bullets:["Stroke / โรคสมองขาดเลือด","Myocardial infarction / กล้ามเนื้อหัวใจขาดเลือด","ภาวะหัวใจล้มเหลว","Refractory HT: SBP/DBP ≥ 140/90 mmHg ขณะรับยาลดความดันโลหิต ≥ 3 กลุ่ม"]},
          ].map(item=>(
            <div key={item.no} style={{padding:"16px 18px",background:item.bg,borderRadius:14,border:`1.5px solid ${item.border}`}}>
              <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:8}}>
                <div style={{width:36,height:36,borderRadius:10,background:item.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <span style={{fontSize:17,fontWeight:800,color:"white"}}>{item.no}</span>
                </div>
                <div>
                  <div style={{fontSize:15,fontWeight:700,color:item.color}}>{item.title}</div>
                  <span style={{fontSize:13,padding:"2px 10px",borderRadius:20,background:item.color,color:"white",fontWeight:600}}>{item.badge}</span>
                </div>
              </div>
              <div style={{fontSize:14,color:item.color,lineHeight:1.7}}>{item.desc}</div>
              {item.bullets&&<ul style={{margin:"8px 0 0",padding:"0 0 0 20px",fontSize:14,color:item.color,lineHeight:1.9}}>{item.bullets.map((b,i)=><li key={i}>{b}</li>)}</ul>}
            </div>
          ))}

          <div style={{padding:"12px 16px",background:"#f0f9ff",borderRadius:12,border:"1px solid #bae6fd",fontSize:14,color:"#0369a1",lineHeight:1.8}}>
            <div style={{fontWeight:700,marginBottom:4}}>📋 เงื่อนไขการต่ออายุ (ข้อ ๒ ในตาราง)</div>
            ใช้เครื่องเฉลี่ย <strong>≥ 4 ชม./วัน ≥ 70% ของระยะเวลา</strong> อย่างน้อย 3 เดือน
            พร้อมเอกสารยืนยันจากเครื่อง
          </div>
        </div>
      )}

      {/* ── Tab 2 ── */}
      {section==="rates" && (
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{padding:"12px 16px",background:"#f0fdf4",borderRadius:12,border:"1px solid #86efac",fontSize:14,color:"#166534",lineHeight:1.7}}>
            <i className="ti ti-currency-baht" style={{marginRight:8,fontSize:15}}></i>
            อัตราที่สำนักงานประกันสังคมกำหนด — สถานพยาบาลเบิกได้ <strong>ไม่เกิน</strong>อัตราต่อไปนี้
          </div>
          {[
            {code:"–",    label:"PSG ชนิดที่ ๑", sub:"มีเจ้าหน้าที่เฝ้าติดตามขณะตรวจทั้งคืน", price:"7,000 บาท", color:"#1e40af", bg:"#dbeafe", border:"#93c5fd", icon:"ti-stethoscope"},
            {code:"–",    label:"PSG ชนิดที่ ๒", sub:"ไม่มีเจ้าหน้าที่เฝ้าติดตาม", price:"6,000 บาท", color:"#7c3aed", bg:"#ede9fe", border:"#a78bfa", icon:"ti-stethoscope"},
            {code:"๓๐๑๒", label:"เครื่อง PAP + อุปกรณ์เสริม", sub:"ต่อชุด — รวมตัวเครื่อง ท่อต่อ อุปกรณ์ครบถ้วน พร้อมใช้งาน", price:"20,000 บาท", color:"#059669", bg:"#d1fae5", border:"#6ee7b7", icon:"ti-device-heart-monitor"},
            {code:"๓๐๑๓", label:"หน้ากากครอบจมูก/ปาก", sub:"ต่อชิ้น (ครั้งที่ ๒ เป็นต้นไป — ใช้อยู่ชำรุด/ใช้งานไม่ได้ ≤ 1 ชิ้น/ปี)", price:"4,000 บาท", color:"#d97706", bg:"#fef9c3", border:"#fde047", icon:"ti-shield"},
          ].map((r,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:16,padding:"16px 18px",background:r.bg,borderRadius:14,border:`1.5px solid ${r.border}`}}>
              <div style={{width:44,height:44,borderRadius:12,background:r.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <i className={`ti ${r.icon}`} style={{fontSize:20,color:"white"}}></i>
              </div>
              <div style={{flex:1}}>
                {r.code!=="–" && <div style={{fontSize:12,color:r.color,fontWeight:600,marginBottom:2}}>รหัส {r.code}</div>}
                <div style={{fontSize:15,fontWeight:700,color:r.color}}>{r.label}</div>
                <div style={{fontSize:14,color:r.color,opacity:.8,marginTop:2,lineHeight:1.5}}>{r.sub}</div>
              </div>
              <div style={{textAlign:"right",flexShrink:0}}>
                <div style={{fontSize:20,fontWeight:800,color:r.color}}>{r.price.split(" ")[0]}</div>
                <div style={{fontSize:13,color:r.color,opacity:.7}}>บาท</div>
              </div>
            </div>
          ))}
          <div style={{padding:"12px 16px",background:"#fff7ed",borderRadius:12,border:"1px solid #fed7aa",fontSize:14,color:"#92400e",lineHeight:1.7}}>
            <i className="ti ti-alert-triangle" style={{marginRight:6,fontSize:14,color:"#d97706"}}></i>
            <strong>หมายเหตุ:</strong> ค่ากรองอากาศ (Filter), กระดาษกรอง และแผ่นกรองฟองน้ำ
            รวมอยู่ในค่าบริการของสถานพยาบาลแล้ว ไม่เบิกแยก
          </div>
        </div>
      )}

      {/* ── Tab 3 ── */}
      {section==="device" && (
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{fontSize:15,fontWeight:700,color:T.navy}}>คุณสมบัติเครื่องอัดอากาศแรงดันบวก (PAP)</div>
          {[
            "สถานพยาบาลต้องจัดหาเครื่องที่มีการรับประกันตัวเครื่อง ≥ 5 ปี หากชำรุดสถานพยาบาลต้องดำเนินการซ่อม/เปลี่ยนเครื่องให้ผู้ประกันตน",
            "ต้องเป็นเครื่องที่ผ่านการรับรองคุณภาพมาตรฐานจากสำนักงานคณะกรรมการอาหารและยา (อย.)",
            "เป็นเครื่องอัดอากาศแรงดันบวก ระดับแรงดัน 1 ระดับ (CPAP) หรือ 2 ระดับ (BiPAP) หรือแบบอัตโนมัติ (Auto CPAP/APAP)",
            "สามารถคำนวณและออกบันทึกการใช้เครื่องขณะให้รักษาด้วยแรงดันบวกเป็นร้อยละของจำนวนวันที่ใช้เฉลี่ย ≥ 4 ชม./วัน ต่อเนื่อง ≥ 1 ปี",
            "บริษัทที่จำหน่ายเครื่องต้องมีระบบติดตามผลและให้ความรู้แก่ผู้ประกันตน (PAP Education)",
          ].map((txt,i)=>(
            <div key={i} style={{display:"flex",gap:12,padding:"12px 16px",background:"#f8fafc",borderRadius:12,border:"1px solid #e2e8f0"}}>
              <div style={{width:28,height:28,borderRadius:8,background:"#7c3aed",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}>
                <span style={{fontSize:14,fontWeight:700,color:"white"}}>{i+1}</span>
              </div>
              <div style={{fontSize:14,color:T.ink,lineHeight:1.7}}>{txt}</div>
            </div>
          ))}
          <div style={{fontSize:15,fontWeight:700,color:T.navy,marginTop:4}}>คุณสมบัติแพทย์ผู้สั่งใช้เครื่อง PAP</div>
          {[
            "อายุรแพทย์/กุมารแพทย์โรคระบบการหายใจและภาวะวิกฤตฯ สาขาประสาทวิทยา",
            "แพทย์ผู้เชี่ยวชาญโสต ศอ นาสิก อายุรแพทย์สาขาประสาทวิทยา",
            "จิตแพทย์การนอนหลับ",
          ].map((txt,i)=>(
            <div key={i} style={{display:"flex",gap:12,padding:"10px 16px",background:"#faf5ff",borderRadius:10,border:"0.5px solid #ddd6fe"}}>
              <i className="ti ti-stethoscope" style={{fontSize:17,color:"#7c3aed",flexShrink:0,marginTop:2}}></i>
              <div style={{fontSize:14,color:"#5b21b6",lineHeight:1.6}}>{txt}</div>
            </div>
          ))}
          <div style={{padding:"12px 16px",background:"#f0fdf4",borderRadius:12,border:"1px solid #86efac",fontSize:14,color:"#166534",lineHeight:1.7}}>
            <i className="ti ti-shield-check" style={{marginRight:6,fontSize:14}}></i>
            <strong>กรณีไม่มีแพทย์เฉพาะทาง:</strong> แพทย์สาขาใกล้เคียงสามารถส่งตรวจได้ตามความเหมาะสม
            (อายุรแพทย์โรคระบบการหายใจฯ, กุมารแพทย์โรคระบบการหายใจฯ, โสต ศอ นาสิก)
          </div>
        </div>
      )}

      {/* ── Tab 4: การรับประกัน ── */}
      {section==="warranty" && (
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{padding:"14px 18px",background:"#f0fdf4",borderRadius:14,border:"1px solid #86efac",display:"flex",alignItems:"center",gap:14}}>
            <div style={{width:48,height:48,borderRadius:12,background:"#059669",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <i className="ti ti-shield-check" style={{fontSize:24,color:"white"}}></i>
            </div>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"#065f46"}}>บริษัท สามเอ็น จำกัด รับประกันเครื่อง CPAP/BiPAP</div>
              <div style={{fontSize:14,color:"#059669",marginTop:2}}>ระยะเวลา <strong>5 ปี</strong> นับจากวันส่งมอบเครื่อง</div>
            </div>
          </div>

          {[
            {icon:"ti-circle-check",color:"#059669",bg:"#d1fae5",border:"#6ee7b7",title:"ขอบเขตที่ครอบคลุม",items:[
              "ความบกพร่องจากกระบวนการผลิต หรือชิ้นส่วนภายในผิดปกติ",
              "เฉพาะตัวเครื่องอัดอากาศแรงดันบวก ไม่รวม Humidifier, ท่อลม, หน้ากาก, filter",
              "การใช้งานเฉลี่ยไม่เกิน 12 ชม./วัน เพื่อรักษาภาวะหยุดหายใจขณะหลับ",
            ]},
            {icon:"ti-circle-x",color:"#dc2626",bg:"#fee2e2",border:"#fca5a5",title:"ขอบเขตที่ไม่ครอบคลุม",items:[
              "การเสื่อมสภาพตามอายุ เช่น เสียงลม เสียงจากการหายใจ",
              "น้ำหรือของเหลวเข้าเครื่อง / เครื่องตกหล่นหรือถูกกระแทก",
              "แมลง ฝุ่น หรือสิ่งแปลกปลอมเข้าเครื่อง",
              "ใช้อุปกรณ์ไม่ได้มาตรฐานผู้ผลิต หรือผิดวัตถุประสงค์",
              "แกะ ดัดแปลง หรือซ่อมโดยผู้ไม่ได้รับอนุญาต",
              "โอนสิทธิ์ให้บุคคลอื่น (สิทธิ์เฉพาะตัวผู้ป่วย)",
              "เหตุสุดวิสัย: ไฟฟ้ากระชาก น้ำท่วม ฟ้าผ่า อัคคีภัย",
            ]},
            {icon:"ti-alert-triangle",color:"#d97706",bg:"#fef9c3",border:"#fde047",title:"เงื่อนไขสำคัญที่ต้องปฏิบัติ",items:[
              "นำเครื่องตรวจเช็ค/บำรุงรักษาอย่างน้อย ปีละ 1 ครั้ง (หากไม่ทำ → สิ้นสุดการรับประกันทันที)",
              "ติดตามผลการรักษากับสถานพยาบาลที่ใช้สิทธิ์ต่อเนื่อง",
              "เครื่องต้องมีข้อมูลการใช้งาน (Usage Data) ที่ตรวจสอบได้",
              "แสดงหลักฐานยืนยันตัวตนทุกครั้งที่นำเครื่องเข้ารับบริการ",
              "ใช้งานอุปกรณ์ตามมาตรฐานผู้ผลิตเท่านั้น",
            ]},
          ].map((sec,i)=>(
            <div key={i} style={{padding:"16px 18px",background:sec.bg,borderRadius:14,border:`1.5px solid ${sec.border}`}}>
              <div style={{fontSize:15,fontWeight:700,color:sec.color,display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                <i className={`ti ${sec.icon}`} style={{fontSize:17}}></i>{sec.title}
              </div>
              <ul style={{margin:0,padding:"0 0 0 18px",fontSize:14,color:sec.color,lineHeight:2,opacity:.9}}>
                {sec.items.map((it,j)=><li key={j}>{it}</li>)}
              </ul>
            </div>
          ))}

          <div style={{padding:"14px 18px",background:"#f8fafc",borderRadius:12,border:"1px solid #e2e8f0",fontSize:14,color:"#475569",lineHeight:1.8}}>
            <div style={{fontWeight:700,color:"#334155",marginBottom:6}}>ขอบเขตการให้บริการตามการรับประกัน</div>
            การรับประกันครอบคลุมเฉพาะการ<strong>ตรวจสอบ ซ่อมแซม หรือเปลี่ยนชิ้นส่วน</strong>เท่านั้น
            <strong> ไม่รวม</strong> ค่าเดินทาง ค่าขนส่งเครื่อง ค่าเช่าเครื่องทดแทน หรือความเสียหายทางอ้อมใดๆ
            เว้นแต่มีข้อตกลงเป็นลายลักษณ์อักษรกับสถานพยาบาล
          </div>
          <div style={{padding:"12px 16px",background:"#eff6ff",borderRadius:12,border:"1px solid #bfdbfe",fontSize:14,color:"#1e40af",lineHeight:1.7}}>
            <i className="ti ti-info-circle" style={{marginRight:6,fontSize:14}}></i>
            <strong>สำหรับสถานพยาบาล:</strong> กรุณาแจ้งและอธิบายหลักเกณฑ์การรับประกันแก่ผู้ประกันตน
            <strong>ก่อนส่งมอบเครื่อง</strong> เมื่อแจ้งแล้วถือว่าผู้ประกันตนได้รับทราบและยอมรับเงื่อนไขแล้ว
          </div>
        </div>
      )}

    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════
//  ระบบแปลภาษา TH → EN ทั้งแอป (แปลข้อความบนหน้าจออัตโนมัติ เมื่อกดปุ่ม EN)
//  ข้อความที่ไม่มีในพจนานุกรม (เช่น ชื่อคน ข้อความที่พิมพ์เอง) จะแสดงตามเดิม
// ════════════════════════════════════════════════════════════════════
const EN_DICT = {"% ของ Sleep Test ทั้งหมด":"% of all Sleep Tests","(ขยายแล้ว {n} ครั้ง)":"(extended {n} times)","(รพ. จะเปิดและปริ้นท์จากไฟล์นี้)":"(the hospital will open and print from this file)","(รอกรอกรุ่น)":"(model pending)","(เครื่องแรก) หรือ ≥ 4 สัปดาห์ (เครื่องถัดไป)":"(first device) or ≥ 4 weeks (next device)","(เปลี่ยนแล้ว)":"(changed)","(เว้นบรรทัด)":"(blank line)","+ นัดทดลอง":"+ Trial appointment","+ เพิ่มนัดหมาย":"+ Add appointment","+ เพิ่มรุ่นเครื่อง":"+ Add device model","+ เพิ่มแพทย์":"+ Add doctor","+ เพิ่มไฟล์":"+ Add file","--- คำอธิบาย ---":"--- Description ---","/วัน)":"/day)","1 = ทดลองบริษัทแรก":"1 = first company trialed","1 คน/วัน":"1 person/day","10 หลัก บังคับ":"10 digits, required","2 กันยายน 2569":"2 September 2026","2 คน/วัน":"2 persons/day","20,000 บาท":"20,000 baht","3 คน/วัน":"3 persons/day","3N Admin — เข้าถึงทุก รพ.":"3N Admin — access to all hospitals","3N Sales / ฝ่ายขาย":"3N Sales","4 ชม./คืน ≥ 1–2 สัปดาห์":"4 hrs/night ≥ 1–2 weeks","4 ชั่วโมง/คืน เป็นระยะเวลา ≥ 1–2 สัปดาห์":"4 hours/night for ≥ 1–2 weeks","4,000 บาท":"4,000 baht","5 ปี":"5 years","6,000 บาท":"6,000 baht","7,000 บาท":"7,000 baht","AHI 15–29 ครั้ง/ชม.":"AHI 15–29 events/hr","AHI Level — ระดับความรุนแรง":"AHI Level — Severity","AHI รวม":"Total AHI","AHI ≥ 30 ครั้ง/ชม.":"AHI ≥ 30 events/hr","Admin assign เวรใน Tab รายเดือน":"Admin assigns shifts in the Monthly tab","BPK สมปก.":"BPK Samut Prakan","Backup ข้อมูล (JSON)":"Backup data (JSON)","CPAP Sales เท่านั้น":"CPAP Sales only","CPAP Sales — รายชื่อผู้ป่วย":"CPAP Sales — Patient List","CPAP กำลังทดลอง":"CPAP on trial","CPAP ขายเดือนนี้":"CPAP sold this month","CPAP-only — ไม่ทำ Sleep Test (":"CPAP-only — no Sleep Test (","CPAP_ข้อมูลทั้งหมด":"CPAP_all_data","Capacity/วัน":"Capacity/day","Case Sleep Test นัดทดลอง CPAP · {n}":"Sleep Test case — CPAP trial appointment · {n}","DD/MM/YYYY (พ.ศ.) เช่น 31/08/2569":"DD/MM/YYYY (B.E.) e.g. 31/08/2569","DN ขาย":"DN (sold)","DN ทดลอง":"DN (trial)","Dashboard — ภาพรวม 3N Sleep Care":"Dashboard — 3N Sleep Care Overview","HN {n} · นัด {n}":"HN {n} · Appt {n}","Import ข้อมูล":"Import data","Import สำเร็จ!":"Import successful!","KB · อัปโหลด":"KB · Upload","Mask ทดลอง":"Trial mask","Mask ที่ซื้อ":"Mask purchased","Moderate OSA + โรคร่วม":"Moderate OSA + comorbidity","Myocardial infarction / กล้ามเนื้อหัวใจขาดเลือด":"Myocardial infarction","PDF, JPG, PNG (ไม่เกิน 5MB)":"PDF, JPG, PNG (max 5MB)","PIN (4-6 หลัก)":"PIN (4-6 digits)","PIN 6 หลัก":"6-digit PIN","PIN เข้าสู่ระบบ (4-6 หลัก) — เว้นว่าง = ไม่ต้อง PIN":"Login PIN (4-6 digits) — leave blank = no PIN","PIN ใช้สำหรับ Login เข้าระบบ — เปลี่ยนได้ตลอดเวลา":"PIN is used to log in — can be changed anytime","PIN ไม่ถูกต้อง":"Incorrect PIN","PIN ไม่ถูกต้อง กรุณาลองใหม่":"Incorrect PIN, please try again","PSG ชนิดที่ ๑":"PSG Type 1","PSG ชนิดที่ ๒":"PSG Type 2","Private (มีประกัน)":"Private (insured)","Private (ไม่มีประกัน)":"Private (uninsured)","Refractory HT: SBP/DBP ≥ 140/90 mmHg ขณะรับยาลดความดันโลหิต ≥ 3 กลุ่ม":"Refractory HT: SBP/DBP ≥ 140/90 mmHg while on ≥ 3 classes of antihypertensives","S/N ขาย":"S/N (sold)","S/N ทดลอง":"S/N (trial)","S/N เครื่องที่ขาย":"S/N of the device sold","Sales ที่รับผิดชอบ":"Responsible Sales","Sales ผู้รับผิดชอบ":"Responsible Sales","Save เป็น .csv แล้ว upload กลับเข้าระบบ":"Save as .csv and upload back to the system","Score/อ่านผล":"Score/Reading","Serial No., ประกัน, หมายเหตุ...":"Serial No., warranty, remarks...","Sleep Tech วันนี้":"Sleep Tech today","Sleep Tech เดือนนี้":"Sleep Tech this month","Sleep Tech — ดูตารางและยืนยันเวร":"Sleep Tech — view schedule and confirm shifts","Slot วันนี้":"Today's slots","Stroke / โรคสมองขาดเลือด":"Stroke","Time < 90% (นาที)":"Time < 90% (min)","Total Sleep Time (นาที)":"Total Sleep Time (min)","Upload ไฟล์ที่กรอกแล้ว":"Upload the completed file","[ต่อเนื่องจาก Sleep Test]":"[Continued from Sleep Test]","[เลื่อนนัด] {n}":"[Rescheduled] {n}","cap 1/วัน":"cap 1/day","case ทุกแพทย์":"cases (all doctors)","case รวม":"total cases","{n} case · {n} ฿":"{n} cases · {n} ฿","{n} case รอกรอก Sleep Report":"{n} cases awaiting Sleep Report","{n} ครั้ง":"{n} times","{n} ครั้ง/ชม.":"{n} events/hr","{n} ซม.":"{n} cm","{n} บาท":"{n} baht","{n} ปี":"{n} yrs","{n} ยกเลิก":"{n} cancelled","{n} ฿":"{n} ฿","{n} โรงพยาบาล":"{n} hospitals","{n} — ทดลอง CPAP {n} วัน":"{n} — CPAP trial {n} days","· กำลังทดลอง":"· On trial","· ขยายเวลาแล้ว":"· Extended","· รอซื้อ":"· Awaiting purchase","· เหลืออีก":"· remaining","ก.ค.":"Jul","ก.พ.":"Feb","ก.ย.":"Sep","กรกฎาคม":"July","กรณีไม่มีแพทย์เฉพาะทาง:":"If there is no specialist:","กรม":"Dept.","กรมบัญชี":"Comptroller General's Dept.","กรมบัญชีกลาง":"Comptroller General's Department","กรรณิกา ศรีลาพัฒน์":"Kannika Srilapat","กรอก PIN":"Enter PIN","กรอก PIN เพื่อยืนยัน":"Enter PIN to confirm","กรอก PIN ใหม่":"Enter new PIN","กรอก Sleep Report":"Fill in Sleep Report","กรอก Sleep Report และเลือกชื่อแพทย์":"Fill in Sleep Report and select doctor","กรองเฉพาะยอดขายของ Sales คนนี้":"Filter to this Sales person's sales only","กรุงเทพ ชร.":"Bangkok Hospital Chiang Rai","กรุงเทพฯ":"Bangkok","กรุณากรอก HN":"Please enter HN","กรุณากรอกชื่อ-นามสกุล":"Please enter full name","กรุณากรอกชื่อ-นามสกุลผู้ป่วย":"Please enter the patient's full name","กรุณากรอกชื่อผู้ป่วย":"Please enter the patient's name","กรุณากรอกชื่อแพทย์ (ภาษาอังกฤษตามที่ใช้ใน Report)":"Please enter the doctor's name (in English as used in the Report)","กรุณากรอกรายละเอียดเครื่องทดลองด้านล่าง":"Please fill in the trial device details below","กรุณากรอกเลขใบอนุญาต เช่น ว. 12345":"Please enter license number, e.g. ว. 12345","กรุณาเลือก รพ.":"Please select a hospital","กรุณาเลือกไฟล์ .pdf เท่านั้น":"Please select a .pdf file only","กรุณาแจ้งและอธิบายหลักเกณฑ์การรับประกันแก่ผู้ประกันตน":"Please inform and explain the warranty terms to the insured","กลับ":"Back","กันยายน":"September","การดำเนินการนี้ไม่สามารถย้อนกลับได้":"This action cannot be undone","การตรวจวัดเหมือนชนิดที่ ๑ เว้นแต่ไม่มีเจ้าหน้าที่เฝ้า":"Same measurements as Type 1, but without a staff member monitoring","การทดลอง / การซื้อเครื่อง CPAP":"CPAP trial / purchase","การรับประกัน":"Warranty","การรับประกันครอบคลุมเฉพาะการ":"Warranty covers only","การรับประกันครอบคลุมเฉพาะการตรวจสอบ ซ่อม หรือเปลี่ยนชิ้นส่วน":"Warranty covers only inspection, repair or replacement of parts","การเสื่อมสภาพตามอายุ เช่น เสียงลม เสียงจากการหายใจ":"Age-related wear, e.g. airflow noise, breathing noise","การเสื่อมสภาพตามอายุการใช้งาน (เสียงลม, เสียงจากการหายใจ)":"Age-related wear (airflow noise, breathing noise)","การใช้งานเฉลี่ยไม่เกิน 12 ชม./วัน เพื่อรักษา OSA":"Average use not exceeding 12 hrs/day for OSA treatment","การใช้งานเฉลี่ยไม่เกิน 12 ชม./วัน เพื่อรักษาภาวะหยุดหายใจขณะหลับ":"Average use not exceeding 12 hrs/day for treating sleep apnea","กำลังจะลบ":"About to delete","กำลังทดลอง":"On trial","กำลังบันทึก…":"Saving…","กำลังย้าย":"Moving","กำลังย้าย:":"Moving:","กำลังอ่านไฟล์...":"Reading file...","กำลังเข้าสู่ระบบ…":"Signing in…","กำลังโหลด SheetJS กรุณารอสักครู่แล้วลองใหม่":"Loading SheetJS, please wait and try again","กำหนดคืนเครื่อง":"Device return due date","กุมภาพันธ์":"February","ก่อนส่งมอบเครื่อง":"Before device handover","ขนาด":"Size","ขนาด Mask":"Mask size","ขยาย":"Extend","ขยายการทดลอง":"Extend trial","ขยายการทดลอง (กำหนดคืนเดิม:":"Extend trial (current return date:","ขยายเวลา":"Extend period","ขยายเวลา (ครั้ง)":"Extension (times)","ขอทดลองเครื่อง CPAP":"Request CPAP trial","ขอบเขตการให้บริการตามการรับประกัน":"Scope of warranty service","ขอบเขตที่ครอบคลุม":"Covered scope","ขอบเขตที่ไม่ครอบคลุม":"Not covered","ขายทั้งหมด":"Total sales","ขายและทดลองเครื่อง CPAP เท่านั้น — ไม่มี PSG / capacity":"CPAP sales and trials only — no PSG / capacity","ข้อความถึง รพ.":"Message to hospital","ข้อมูล":"Data","ข้อมูลการซื้อเครื่อง":"Device purchase information","ข้อมูลติดต่อ":"Contact information","ข้อมูลปัจจุบันจะถูก":"Current data will be","ข้อมูลผู้ป่วย":"Patient information","ข้อมูลลับ":"Confidential","ข้อมูลส่วนตัว":"Personal information","ข้าราชการ":"Civil servant","ข้าวฟ่าง":"Khaofang","คน)":"persons)","ครบวงจร ตั้งแต่นัดหมาย → ผลออก → ทดลองเครื่อง":"Complete workflow from appointment → results → device trial","ครอบคลุม":"Covered","ครั้ง":"times","ครึ่งคืน (Dx+Tx)":"Split night (Dx+Tx)","คลิกเพื่ออัปโหลดสัญญา":"Click to upload contract","คลิกเพื่ออัปโหลดใบเสนอราคา":"Click to upload quotation","คลิกเพื่อเลือกไฟล์ PDF":"Click to select a PDF file","คลิกเพื่อแนบ PDF ผลทดลองรุ่นนี้":"Click to attach the trial result PDF for this model","คลิกเพื่อแนบ Sleep Report PDF":"Click to attach Sleep Report PDF","คลิกเพื่อแนบ Trial Report PDF":"Click to attach Trial Report PDF","ความบกพร่องจากกระบวนการผลิต หรือชิ้นส่วนภายในผิดปกติ":"Manufacturing defects or abnormal internal components","ความบกพร่องจากกระบวนการผลิต หรือชิ้นส่วนภายในเครื่องผิดปกติ":"Manufacturing defects or abnormal internal components of the device","คอม":"Comm.","คอม:":"Comm.:","คอมมิชชัน (%)":"Commission (%)","คอลัมน์: HN · ชื่อ · เบอร์ · วันนัด · ประเภท · สิทธิ์ · โรคประจำตัว":"Columns: HN · Name · Phone · Appt date · Type · Coverage · Underlying disease","คะแนน 0–8":"Score 0–8","คำแนะนำ":"Recommendation","คืน":"Return","คืนสถานะ":"Restore status","คืนเครื่องแล้ว":"Device returned","คุณสมบัติเครื่อง":"Device specifications","คุณสมบัติเครื่องอัดอากาศแรงดันบวก (PAP)":"Positive airway pressure (PAP) device specifications","คุณสมบัติแพทย์ผู้สั่งใช้เครื่อง":"Qualifications of the prescribing doctor","คุณสมบัติแพทย์ผู้สั่งใช้เครื่อง PAP":"Qualifications of the PAP prescribing doctor","ค่า AHI (events/hr)":"AHI (events/hr)","ค่า Default":"Default","ค่า Score (บาท)":"Score fee (baht)","ค่า Score/อ่านผล (บาท)":"Score/Reading fee (baht)","ค่าคอม %":"Commission %","ค่าคอม % (Admin)":"Commission % (Admin)","ค่าคอม % (Default 2%)":"Commission % (Default 2%)","ค่าคอม (บาท)":"Commission (baht)","ค่าคอมรวม":"Total commission","ค่าคอมรวม (Admin)":"Total commission (Admin)","ค่าตอบแทนจะคำนวณตาม case ต่อวันต่อ รพ. — Export Excel จะแสดงค่าตอบแทนรายผู้ป่วยอัตโนมัติ":"Compensation is calculated per case per day per hospital — Excel export shows per-patient compensation automatically","ค่าติด (บาท)":"Standby fee (baht)","ค่าติด 1 case/วัน (บาท)":"Fee for 1 case/day (baht)","ค่าติด 2+ case/วัน/case (บาท)":"Fee for 2+ cases/day/case (baht)","ค่าอ่านผลต่อ case (บาท) — แยกตามสิทธิ์การรักษา":"Reading fee per case (baht) — by coverage type","ค่าอ่านผลรายเดือน":"Monthly reading fees","ค่าเดินทาง ค่าขนส่ง ค่าเช่าเครื่องทดแทน หรือความเสียหายทางอ้อม":"Travel, transport, replacement device rental or indirect damages","ค้นจาก HN":"Search by HN","ค้นจากชื่อ":"Search by name","ค้นจากเบอร์":"Search by phone","ค้นหา":"Search","ค้นหาข้ามทุกเดือน ทุกปีได้เลย":"Search across all months and years","ค้นหาชื่อ / HN...":"Search name / HN...","ค้นหาชื่อ / ใบอนุญาต / สาขา":"Search name / license / specialty","ค้นหาผู้ป่วย":"Patient search","ค้นหาโรงพยาบาล...":"Search hospital...","งดให้บริการ":"Service suspended","งดให้บริการชั่วคราว":"Service temporarily suspended","งดให้บริการวันนี้":"Service suspended today","ง่วงปานกลาง":"Moderately sleepy","ง่วงมาก":"Very sleepy","ง่วงเล็กน้อย":"Slightly sleepy","จ":"Mon","จองวันที่1/10/69":"Booked 1/10/69","จองวันที่1/7/69":"Booked 1/7/69","จะถูกยกเลิก กรุณาระบุเหตุผล":"will be cancelled, please give a reason","จังหวัด":"Province","จัดการ CPAP Sales":"Manage CPAP Sales","จัดการ Sleep Technician":"Manage Sleep Technicians","จัดการข้อมูล":"Manage data","จัดการข้อมูลแพทย์":"Doctor Management","จัดการข้อมูลแพทย์ — ประวัติและค่าอ่านผล":"Doctor Management — Profiles & Reading Fees","จัดการสัญญาและใบเสนอราคา":"Manage contracts and quotations","จัดการโรงพยาบาล":"Hospital Management","จันทร์":"Monday","จำนวน case":"Number of cases","จิตแพทย์การนอนหลับ":"Sleep psychiatrist","จุฬาฯ":"Chulalongkorn","ชญานิศ พอจิต":"Chayanit Porjit","ชนภา สังข์ช่วย":"Chanapa Sangchuay","ชนิด":"Type","ชนิด PSG":"PSG type","ชลบุรี":"Chonburi","ชิ้น":"pcs","ชื่อ":"Name","ชื่อ (อังกฤษ — แสดงใน Report)":"Name (English — shown on Report)","ชื่อ (อังกฤษ)":"Name (English)","ชื่อ Sales (Admin)":"Sales name (Admin)","ชื่อ Tech":"Tech name","ชื่อ-นามสกุล":"Full name","ชื่อ-นามสกุล (ภาษาอังกฤษ)":"Full name (English)","ชื่อ-นามสกุล (ภาษาไทย)":"Full name (Thai)","ชื่อ-นามสกุล (อังกฤษ)":"Full name (English)","ชื่อ-นามสกุล (ไทย)":"Full name (Thai)","ชื่อ-นามสกุล *":"Full name *","ชื่อ-นามสกุล Sales คนใหม่":"Full name of new Sales person","ชื่อผู้ป่วย":"Patient name","ชื่อย่อ":"Short name","ชื่อเต็ม เช่น รพ. จุฬาลงกรณ์":"Full name, e.g. Chulalongkorn Hospital","ชื่อเล่น":"Nickname","ชื่อเล่น (ไม่บังคับ)":"Nickname (optional)","ชื่อเล่น:":"Nickname:","ชื่อเหล่านี้จะแสดงใน Sale Report 3N และ Dropdown เลือก Sales":"These names will appear in the Sale Report 3N and the Sales dropdown","ซื้อกับบริษัท":"Bought from a company","ซื้อกับบริษัทอื่น":"Bought from another company","ซื้อกับบริษัทอื่น (ชื่อบริษัท)":"Bought from another company (company name)","ซื้อกับบริษัทอื่น (หมายเหตุ)":"Bought from another company (note)","ซื้อหลังทดลอง":"Purchased after trial","ซื้อเครื่อง":"Buy device","ซื้อแล้ว":"Purchased","ซื้อแล้ว (เดือนนี้)":"Purchased (this month)","ซื้อโดยไม่ทดลอง":"Purchase without trial","ซ่อนตารางทั้งปี":"Hide full-year table","ซ้ำ":"Duplicate","ฐานข้อมูลกลาง (Cloud) ยังว่างอยู่":"Central database (Cloud) is empty","ดาวน์โหลด Template":"Download Template","ดาวน์โหลดไฟล์ Template (.csv) แล้วกรอกข้อมูลผู้ป่วยใน Excel หรือ Google Sheets":"Download the Template file (.csv), then fill in patient data in Excel or Google Sheets","ดาวน์โหลดไม่สำเร็จ":"Download failed","ดีบุก":"Dibuk","ดึงนัดหมายทั้งหมดออกเป็น":"Export all appointments as","ดู":"View","ดู / Print":"View / Print","ดู / Print รายงาน Sleep Report":"View / Print Sleep Report","ดู/เพิ่ม/แก้ไขทุก รพ.":"View / add / edit all hospitals","ดูตาราง →":"View schedule →","ดูตารางทั้งปี":"View full-year table","ดูทั้งหมด":"View all","ดูทั้งหมด →":"View all →","ดูทุก รพ. + ยืนยันเวร":"View all hospitals + confirm shifts","ต.ค.":"Oct","ตรวจสอบ ซ่อมแซม หรือเปลี่ยนชิ้นส่วน":"Inspection, repair or replacement of parts","ตรวจแล้ว":"Tested","ตัดสินใจ":"Decision","ตัวอย่าง 1 รายการ":"1 sample row","ตัวเลขล้วน ไม่ต้องมีขีด":"Digits only, no dashes","ตั้งค่า PIN":"PIN Settings","ตั้งค่า PIN เจ้าหน้าที่":"Staff PIN Settings","ตั้งค่า PIN เจ้าหน้าที่ 3N":"3N Staff PIN Settings","ตั้งเป็นวันหยุดบริษัท":"Set as company holiday","ตั้งแต่":"From","ตารางนัดหมายรายเดือน":"Monthly Appointment Calendar","ตารางเวร":"Shift Schedule","ตารางเวร Sleep Tech":"Sleep Tech Shift Schedule","ตำแหน่ง":"Position","ติด 1 case":"Standby 1 case","ติด 2+ case":"Standby 2+ cases","ติดตามการทดลอง CPAP และ request การทดลอง CPAP":"CPAP Trial Tracking & Trial Requests","ติดตามผลการรักษากับสถานพยาบาลที่ใช้สิทธิ์ต่อเนื่อง":"Follow up treatment at the hospital where the insured continues to use their benefit","ติดตามอาการ":"Follow-up","ติดต่อแล้ว":"Contacted","ตุลาคม":"October","ต่อชิ้น (ครั้งที่ ๒ เป็นต้นไป — ใช้อยู่ชำรุด/ใช้งานไม่ได้ ≤ 1 ชิ้น/ปี)":"per piece (2nd time onward — current one damaged/unusable, ≤ 1 piece/year)","ต่อชิ้น (ครั้งที่ ๒ เป็นต้นไป) — ใช้อยู่ชำรุด/ใช้งานไม่ได้ ≤ 1 ชิ้น/ปี":"per piece (2nd time onward) — current one damaged/unusable, ≤ 1 piece/year","ต่อชุด — รวมตัวเครื่อง ท่อต่อ อุปกรณ์ครบถ้วน พร้อมใช้งาน":"per set — complete device, tubing and accessories, ready to use","ต่อชุด — ใช้ร่วมกับหน้ากากครอบจมูกหรือปาก":"per set — used with a nasal or full-face mask","ต่อเครื่อง":"per unit","ต้องการยานอนหลับ":"Requires sleeping pills","ต้องติดตามผลการรักษากับสถานพยาบาลที่ใช้สิทธิ์ต่อเนื่อง":"Treatment follow-up with the hospital where the insured continues to use their benefit is required","ต้องนำเครื่องตรวจเช็ค/บำรุงรักษาอย่างน้อย ปีละ 1 ครั้ง (หากไม่ทำ → สิ้นสุดการรับประกัน)":"The device must be inspected/serviced at least once a year (otherwise the warranty ends)","ต้องเป็นเครื่องที่ผ่านการรับรองคุณภาพมาตรฐานจากสำนักงาน อย.":"The device must be quality-certified by the Thai FDA","ต้องเป็นเครื่องที่ผ่านการรับรองคุณภาพมาตรฐานจากสำนักงานคณะกรรมการอาหารและยา (อย.)":"The device must be quality-certified by the Food and Drug Administration (Thai FDA)","ถึง":"To","ทดลอง CPAP":"CPAP trial","ทดลอง:":"Trial:","ทดลองเครื่อง":"Device trial","ทดลองเครื่องกับ บริษัท สามเอ็น จำกัด":"Device trial with 3N Co., Ltd.","ทดลองเครื่องต่อ":"Continue trial","ทดลองเสร็จ":"Trial finished","ทดลองเสร็จสิ้น — รับเครื่องคืนแล้ว":"Trial finished — device returned","ทดลองเสร็จแล้ว":"Trial finished","ทดลองแล้ว":"Tried","ทั้งคืน (≥6 ชม.)":"Whole night (≥6 hrs)","ทั้งหมด":"All","ที่":"at","ทุก Sales":"All Sales","ทุก รพ.":"All hospitals","ทุก_Sales":"All_Sales","ทุก_รพ":"All_hospitals","ทุกท่า":"All positions","ธ.ค.":"Dec","ธันวาคม":"December","น.ส./นาย/นาง":"Ms./Mr./Mrs.","นัดทั้งหมด":"All appointments","นัดฟังผล":"Results appointment","นัดฟังผล PSG":"PSG results appointment","นัดฟังผลหลังทดลอง":"Post-trial results appointment","นัดรับเครื่อง":"Device pickup appointment","นัดวันนี้":"Today's appointments","นัดหมาย":"Appointments","นัดหมาย · รพ. · Sleep Tech · เวร · การตั้งค่าทั้งหมด":"Appointments · Hospitals · Sleep Tech · Shifts · All settings","นัดหมายของ":"Appointments of","นับจากวันส่งมอบเครื่อง":"Counted from the device handover date","นับตาม \"วันที่อ่านผล\" ในรอบบิล 26–25 · คลิกแถวเพื่อดูรอบนั้นในการ์ดด้านล่าง":"Counted by \"reading date\" within the 26–25 billing cycle · click a row to see that cycle in the cards below","นำหน้าด้วยคำนำหน้า เช่น นาย/น.ส./นาง":"Start with a title, e.g. Mr./Ms./Mrs.","นำเข้า Excel":"Import Excel","นำเข้าข้อมูลเดิมเข้า Cloud":"Import existing data into Cloud","นำเข้านัดหมายจาก Excel / CSV":"Import appointments from Excel / CSV","นำเครื่องตรวจเช็ค/บำรุงรักษาอย่างน้อย ปีละ 1 ครั้ง (หากไม่ทำ → สิ้นสุดการรับประกันทันที)":"Bring the device for inspection/servicing at least once a year (otherwise the warranty ends immediately)","น้ำหนัก (กก.)":"Weight (kg)","น้ำหรือของเหลวเข้าเครื่อง / เครื่องตกหล่นหรือถูกกระแทก":"Water or liquid entering the device / device dropped or hit","น้ำเข้าเครื่อง, ตกหล่น, แมลงหรือสิ่งแปลกปลอมเข้า":"Water in the device, dropped, insects or foreign objects entering","บ. อื่น: {n}":"Other co.: {n}","บริษัท":"Company","บริษัท สามเอ็น จำกัด":"3N Co., Ltd.","บริษัท สามเอ็น จำกัด รับประกันเครื่อง CPAP/BiPAP":"3N Co., Ltd. warranty for CPAP/BiPAP devices","บริษัทที่จำหน่ายต้องมีระบบติดตามผลและให้ความรู้แก่ผู้ประกันตน (PAP Education)":"The selling company must have a follow-up system and educate the insured (PAP Education)","บริษัทที่จำหน่ายเครื่องต้องมีระบบติดตามผลและให้ความรู้แก่ผู้ประกันตน (PAP Education)":"The company selling the device must have a follow-up system and educate the insured (PAP Education)","บริษัทที่ผู้ป่วยซื้อ เช่น HN care, Med Tech...":"Company the patient bought from, e.g. HN care, Med Tech...","บริษัทหยุด":"Company closed","บริษัทอื่นที่ทดลอง (ลำดับ/วันที่)":"Other companies trialed (order/date)","บริษัทอื่นที่ผู้ป่วยทดลอง / ติดต่อ (เพื่อดู Timeline)":"Other companies the patient trialed / contacted (for the timeline)","บริษัทอื่นๆ (พิมพ์ชื่อ)":"Other companies (type name)","บัญชีนี้ยังไม่มีสิทธิ์ในระบบ":"This account has no access to the system yet","บัญชีไม่ตรงกับที่เลือก":"Account does not match the selection","บันทึก":"Save","บันทึก PIN":"Save PIN","บันทึก Report":"Save Report","บันทึก → ซื้อกับบริษัทอื่น":"Save → Bought from another company","บันทึก → ซื้อแล้ว":"Save → Purchased","บันทึกการขยาย":"Save extension","บันทึกการซื้อ":"Save purchase","บันทึกการทดลอง CPAP":"Save CPAP trial","บันทึกข้อมูลทั้งหมดเป็นไฟล์":"Save all data as a file","บันทึกทั้งหมด":"Save all","บันทึกนัดหมาย":"Save appointment","บันทึกสัญญา":"Save contract","บันทึกอัตโนมัติ":"Auto-save","บันทึกเรียบร้อย":"Saved successfully","บันทึกแล้ว ·":"Saved ·","บันทึกแล้ว ✓":"Saved ✓","บันทึกแล้ว!":"Saved!","บันทึกไฟล์":"Save file","บันทึกไม่สำเร็จ: {n}":"Save failed: {n}","บาท":"baht","บาท (":"baht (","บาท จาก":"baht from","บาท/case":"baht/case","ปกติ":"Normal","ปฏิทิน":"Calendar","ปฏิทิน Sleep Technician":"Sleep Technician Calendar","ปฏิทิน Tech":"Tech Calendar","ประกัน":"Insurance","ประกันสังคม":"Social Security","ประกันสังคม / เงินสด / ข้าราชการ / ประกันสุขภาพ / รัฐวิสาหกิจ":"Social Security / Cash / Civil Servant / Health Insurance / State Enterprise","ประกันสังคม | เงินสด | ข้าราชการ | ประกันสุขภาพ | รัฐวิสาหกิจ":"Social Security | Cash | Civil Servant | Health Insurance | State Enterprise","ประกันสุขภาพ":"Health Insurance","ประวัติ":"Profile","ประวัติการขยาย":"Extension history","ประวัติแพทย์และค่าอ่านผล":"Doctor profile and reading fees","ประวัติและข้อมูลติดต่อ":"Profile and contact information","ประเภทการตรวจ":"Test type","ประเภทตรวจ:":"Test type:","ประเภทนัด":"Appointment type","ประเภทนัดหมาย *":"Appointment type *","ปลอดภัย":"Secure","ปสค./กรม:":"SSO/Dept.:","ปสส.":"SSO","ปิด":"Close","ปิดใช้งาน":"Inactive","ปี":"Year","ปี {n}":"Year {n}","ปี{n}":"Year {n}","ผลการตัดสินใจ":"Decision result","ผลการทดลองจาก 3N":"Trial results from 3N","ผลตรวจ PSG = AHI":"PSG result = AHI","ผลตรวจการนอนหลับ (Sleep Test / PSG)":"Sleep test results (Sleep Test / PSG)","ผลทดลอง.pdf":"trial_result.pdf","ผลออก 14 วัน":"Results in 14 days","ผลออกแล้ว":"Results ready","ผลออกแล้ว ยังไม่มีแพทย์อ่าน":"Results ready, no doctor has read yet","ผลออกใน {n} วัน":"Results in {n} days","ผู้ป่วย {n} มีนัดทดลอง CPAP อยู่แล้วในระบบ":"Patient {n} already has a CPAP trial appointment in the system","ผู้ป่วยขอเลื่อน":"Patient requested reschedule","ผู้ป่วยซื้อเครื่องกับบริษัทอื่น (ไม่นับเป็นยอดขาย 3N)":"Patient bought a device from another company (not counted as 3N sales)","ผู้ป่วยติดธุระ":"Patient had other commitments","ผู้ป่วยต้องผ่าน":"Patient must pass","ผู้ป่วยไม่สบาย":"Patient unwell","ผู้รับบริการต้องแสดงหลักฐานยืนยันตัวตนเมื่อนำเครื่องเข้ารับบริการ":"The client must show proof of identity when bringing the device for service","พ":"Wed","พ.ค.":"May","พ.ย.":"Nov","พฤ":"Thu","พฤศจิกายน":"November","พฤษภาคม":"May","พฤหัส":"Thursday","พิมพ์ชื่อ Mask...":"Type mask name...","พิมพ์ชื่อ, HN หรือเบอร์โทรด้านบน":"Type a name, HN or phone number above","พิมพ์ชื่อผู้ป่วย, HN, หรือเบอร์โทร...":"Type patient name, HN, or phone...","พุธ":"Wednesday","ฟังผลแล้ว":"Results received","ภาพรวมทีม":"Team overview","ภายใต้เงื่อนไขต่อไปนี้":"Under the following conditions","ภาวะหัวใจล้มเหลว":"Heart failure","ภูเก็ต":"Phuket","ม.ค.":"Jan","มกราคม":"January","มิ.ย.":"Jun","มิถุนายน":"June","มี.ค.":"Mar","มีนาคม":"March","มีระดับความรุนแรงของโรคหยุดหายใจขณะหลับจากการอุดกั้นระดับมาก (AHI ≥ 30 ครั้ง/ชม.)":"Severe obstructive sleep apnea (AHI ≥ 30 events/hr)","มีเจ้าหน้าที่เฝ้าติดตามขณะตรวจทั้งคืน":"Staff monitor throughout the whole night of testing","มีแพทย์ชื่อนี้อยู่แล้ว":"A doctor with this name already exists","ยก":"Lift","ยกเลิก":"Cancel","ยกเลิก)":"Cancel)","ยกเลิกการทดลอง":"Cancel trial","ยกเลิกนัด":"Cancel appointment","ยกเลิกนัดหมาย":"Cancel appointment","ยกเลิกนัดหมาย — ระบุเหตุผล":"Cancel appointment — give a reason","ยกเลิกวันหยุดบริษัท":"Cancel company holiday","ยกเลิกโดย รพ.":"Cancelled by hospital","ยอดขาย":"Sales","ยอดขายรวม":"Total sales","ยอดขายรายเดือน ปี":"Monthly sales, year","ยอดค่าบริการ Sleep Test แยกตาม รพ.":"Sleep Test service fees by hospital","ยอดค่าบริการแยกตาม Sleep Tech":"Service fees by Sleep Tech","ยังไม่ assign":"Not yet assigned","ยังไม่ assign Tech วันนี้":"No Tech assigned today","ยังไม่ตัดสินใจ":"Undecided","ยังไม่มี":"None yet","ยังไม่มีการซื้อ":"No purchase yet","ยังไม่มีข้อมูลรอบนี้":"No data for this cycle yet","ยังไม่มีข้อมูลในรอบนี้":"No data in this cycle yet","ยังไม่มีนัด":"No appointments yet","ยังไม่มีนัดหมาย":"No appointments yet","ยังไม่มีรายชื่อ Sales — กรอกชื่อแล้วกด \"เพิ่ม\" ด้านบนค่ะ":"No Sales people yet — type a name and press \"Add\" above","ยังไม่มีเวรเดือนนี้":"No shifts this month","ยังไม่วางบิล":"Not yet invoiced","ยังไม่ได้นัดรับเครื่อง":"Device pickup not yet scheduled","ยานอนหลับ":"Sleeping pills","ยินดีต้อนรับ":"Welcome","ยี่ห้อ":"Brand","ยี่ห้อที่ขอ":"Requested brand","ยืนยัน":"Confirm","ยืนยันยกเลิก":"Confirm cancellation","ยืนยันยกเลิกนัด":"Confirm appointment cancellation","ยืนยันลบ":"Confirm delete","ยืนยันว่าต้องการลบนัดหมายนี้ออกจากระบบ":"Confirm that you want to delete this appointment from the system","ยืนยันเลื่อนนัด":"Confirm reschedule","ยืนยันแล้ว":"Confirmed","ย้ายวัน":"Move day","รพ.":"Hospital","รพ. กรุงเทพ BHQ":"Bangkok Hospital BHQ","รพ. กรุงเทพ เชียงราย":"Bangkok Hospital Chiang Rai","รพ. ขอปิดห้อง":"Hospital closed the room","รพ. ขอเลื่อน":"Hospital requested reschedule","รพ. จุฬาลงกรณ์":"Chulalongkorn Hospital","รพ. ดีบุก ภูเก็ต":"Dibuk Hospital Phuket","รพ. ทำ Sleep Test ปกติ มี capacity และราคา PSG":"Hospital performs regular Sleep Tests, with capacity and PSG price","รพ. บางปะกอก 3":"Bangpakok 3 Hospital","รพ. บางปะกอก 8":"Bangpakok 8 Hospital","รพ. บางปะกอก สมุทรปราการ":"Bangpakok Samut Prakan Hospital","รพ. พญาไท ศรีราชา":"Phyathai Sriracha Hospital","รพ. ราชพิพัฒน์":"Rajavithi Hospital","รพ. ราษฎร์บูรณะ":"Rasdabuna Hospital","รพ. วิภาราม":"Vibharam Hospital","รพ. สมิติเวช ศรีนครินทร์":"Samitivej Srinakarin Hospital","รพ. โอเวอร์บรูค เชียงราย":"Overbrook Hospital Chiang Rai","รวม (บาท)":"Total (baht)","รวมค่าอ่านผลรอบนี้":"Total reading fees this cycle","รหัส":"Code","รอ PDF":"Awaiting PDF","รอ Sales ติดต่อนัดทดลองเครื่อง":"Awaiting Sales to arrange the device trial","รอ Sales บันทึกข้อมูลการทดลอง":"Awaiting Sales to record trial data","รอ Sales บันทึกข้อมูลเครื่องทดลอง":"Awaiting Sales to record trial device data","รอกรอก Report":"Awaiting Report","รองรับ .pdf เท่านั้น (ไฟล์จะเก็บในระบบ)":".pdf only (file is stored in the system)","รองรับทั้ง format นี้ และ format Excel ของ รพ. โดยตรง":"Supports this format and the hospitals' own Excel format","รองรับหลายรายการในครั้งเดียว":"Multiple entries at once supported","รองรับเฉพาะไฟล์ PDF, JPG, PNG":"PDF, JPG, PNG files only","รองรับไฟล์:":"Supported files:","รอซื้อ {n} ราย":"{n} awaiting purchase","รอซื้อเครื่อง":"Awaiting device purchase","รอตรวจ":"Awaiting test","รอทดลอง":"Awaiting trial","รอบ":"Cycle","รอบคอ":"Neck circumference","รอบคอ (ซม.)":"Neck circumference (cm)","รอบนี้อ่านผล":"Read this cycle","รอบบิล (":"Billing cycle (","รอผลการตรวจ — Tech / Admin กำลังดำเนินการ":"Awaiting test results — Tech / Admin in progress","รอแพทย์อ่านผล":"Awaiting doctor's reading","ระดับ":"Level","ระดับความรุนแรงมาก (AHI ≥ 30 ครั้ง/ชม.)":"Severe (AHI ≥ 30 events/hr)","ระดับปานกลาง (AHI 15–29 ครั้ง/ชม.) ร่วมกับโรคใดโรคหนึ่ง:":"Moderate (AHI 15–29 events/hr) with any one of the following:","ระบบ":"System","ระบบการนัดหมายตรวจการนอนหลับ":"Sleep Test Appointment System","ระบบจัดการผู้ป่วย Sleep Test & CPAP":"Sleep Test & CPAP Patient Management System","ระบุรุ่น Mask":"Specify mask model","ระบุรุ่น Mask...":"Specify mask model...","ระบุเหตุผล...":"Specify reason...","ระบุเหตุผลการยกเลิก":"Specify cancellation reason","ระบุเหตุผลอื่นๆ...":"Specify other reasons...","ระบุโรค เช่น DM, HT (ถ้าไม่มีเว้นว่าง)":"Specify conditions, e.g. DM, HT (leave blank if none)","ระยะเวลา":"Duration","รัฐบาล":"Government","รัฐวิสา":"State Ent.","รัฐวิสาหกิจ":"State Enterprise","รับประกันตัวเครื่อง CPAP/BiPAP":"Warranty for the CPAP/BiPAP device itself","รับเครื่องแล้ว":"Device received","รับเงินแล้ว":"Payment received","ราคา":"Price","ราคา (บาท)":"Price (baht)","ราคา:":"Price:","ราคาขาย (บาท)":"Sale price (baht)","ราคาตรวจ PSG (บาท)":"PSG test price (baht)","ราคาตรวจ PSG ต่อ case (บาท)":"PSG test price per case (baht)","ราคาต่อ case (บาท)":"Price per case (baht)","ราคาเครื่อง (บาท)":"Device price (baht)","ราชการ":"Government","ราชพิพัฒน์":"Rajavithi","ราย":"cases","ราย → กดดูรายชื่อ":"cases → click to see the list","ราย...":"cases...","รายการ":"Item","รายการ)":"items)","รายการขาย (":"Sales list (","รายการที่ค้นพบสำหรับ":"Results found for","รายงาน":"Reports","รายงาน →":"Reports →","รายงานสรุป":"Summary Reports","รายชื่อ Sales (":"Sales list (","รายชื่อ-นามสกุล":"Full names","รายชื่อผู้ป่วย":"Patient list","รายชื่อผู้ป่วย (":"Patient list (","รายบุคคล":"Individual","รายปี":"Yearly","รายเดือน":"Monthly","รายได้ PSG":"PSG revenue","รายได้ PSG รวม":"Total PSG revenue","รายได้ค่าตรวจ PSG":"PSG test revenue","รายได้รวม (บาท)":"Total revenue (baht)","ราษฎร์บูรณะ":"Rasdabuna","รุ่น / เหตุผล (ถ้าทราบ) เช่น ราคาถูกกว่า":"Model / reason (if known), e.g. cheaper price","รุ่น CPAP":"CPAP model","รุ่น Mask":"Mask model","รุ่น Mask + ขนาด":"Mask model + size","รุ่น Mask ที่ซื้อ":"Mask model purchased","รุ่นทดลองที่ 1":"Trial model 1","รุ่นทดลองที่ 2":"Trial model 2","รุ่นทดลองที่ 3":"Trial model 3","รุ่นที่":"Model no.","รุ่นที่ขอ":"Requested model","รุ่นที่ซื้อ":"Model purchased","รุ่นที่ทดลอง":"Model trialed","รุ่นหน้ากาก (Mask)":"Mask model","รุ่นเครื่อง":"Device model","รุ่นเครื่อง CPAP/BiPAP":"CPAP/BiPAP model","รูปแบบข้อความที่รองรับ":"Supported message formats","ลบ":"Delete","ลบ PIN":"Delete PIN","ลบถาวร":"Delete permanently","ลบที่นำเข้าล่าสุด":"Delete latest import","ลบนัดหมาย":"Delete appointment","ลบรุ่นนี้":"Delete this model","ลบรูป":"Remove photo","ลองค้นด้วยชื่อเต็ม, HN, หรือเบอร์โทรอีกครั้ง":"Try again with the full name, HN, or phone number","ลำดับ":"No.","ลำดับทดลอง:":"Trial order:","ลำดับทดลองกับ 3N":"Trial order with 3N","ลำดับทดลองกับบริษัทต่างๆ:":"Trial order with each company:","ลำดับที่ทดลอง":"Trial order","ลำดับที่ทดลองกับ 3N (เทียบกับบริษัทอื่น)":"Trial order with 3N (vs. other companies)","ว.":"Lic.","ว. 12345":"Lic. 12345","ว. 27147":"Lic. 27147","ว. 37354":"Lic. 37354","ว. 39115":"Lic. 39115","ว. 55648":"Lic. 55648","วัน":"days","วัน ·":"days ·","วันตรวจ PSG":"PSG test date","วันทดลองที่ 1":"Trial day 1","วันทดลองที่ 2":"Trial day 2","วันทดลองที่ 3":"Trial day 3","วันทำงาน":"Working days","วันที่":"Date","วันที่:":"Date:","วันที่ขอ":"Request date","วันที่ขอทดลอง":"Trial request date","วันที่ขาย":"Sale date","วันที่ซื้อ":"Purchase date","วันที่ตรวจ":"Test date","วันที่ตรวจ PSG":"PSG test date","วันที่นัดหมาย":"Appointment date","วันที่สัญญา":"Contract date","วันที่ส่งชื่อ":"Name submission date","วันที่ออกรายงาน":"Report issue date","วันที่อ่านผล":"Reading date","วันที่เริ่มงาน":"Start date","วันที่เริ่มทดลอง":"Trial start date","วันที่ใหม่":"New date","วันนัดหมาย":"Appointment date","วันนัดหมาย (DD/MM/YYYY พ.ศ.)":"Appointment date (DD/MM/YYYY B.E.)","วันนัดใหม่":"New appointment date","วันนี้":"Today","วันหยุดนักขัตฤกษ์":"Public holidays","วันเริ่มทดลอง":"Trial start date","วางข้อความจาก Line":"Paste text from Line","วางบิลแล้ว":"Invoiced","วิภาราม":"Vibharam","ว่าง":"Available","ศ":"Fri","ศุกร์":"Friday","ส":"Sat","ส.ค.":"Aug","สถานพยาบาลต้องจัดหาเครื่องที่มีการรับประกันตัวเครื่อง ≥ 5 ปี":"The hospital must supply devices with a warranty on the device itself of ≥ 5 years","สถานะ":"Status","สถานะ CPAP ผู้ป่วย":"Patient CPAP status","สถานะ Sleep Test":"Sleep Test status","สถานะตรวจ":"Test status","สถานะนัด":"Appointment status","สถานะบิล":"Invoice status","สถานะใบแจ้งหนี้":"Invoice status","สมิติเวช":"Samitivej","สมุทรปราการ":"Samut Prakan","สรุป":"Summary","สรุปการขาย CPAP":"CPAP sales summary","สรุปภาพรวม":"Overview","สร้างนัดทดลองเครื่องให้ผู้ป่วยรายนี้":"Create a device trial appointment for this patient","สังกัด / โรงพยาบาล":"Affiliation / Hospital","สัญญา":"Contract","สัญญา:":"Contract:","สาขา / ความเชี่ยวชาญ":"Specialty / Expertise","สำหรับสถานพยาบาล:":"For hospitals:","สิงหาคม":"August","สิทธิ์:":"Coverage:","สิทธิ์การรักษา":"Coverage type","สิทธิ์นี้ผลออกภายใน 14 วัน":"Results within 14 days for this coverage","สิทธิ์ประกันสังคม":"Social Security coverage","สิทธิ์ประกันสุขภาพ":"Health insurance coverage","สิทธิ์เบิก-กรมบัญชีกลาง":"Civil servant (Comptroller General's Dept.) coverage","สิทธิ์เบิกจ่ายตรง":"Direct billing coverage","ส่งคำขอทดลองเครื่อง":"Submit device trial request","ส่งคำขอทดลองเครื่องของ {n} แล้ว — ทีม 3N จะติดต่อกลับ":"Device trial request for {n} submitted — the 3N team will contact you","ส่งรายชื่อแล้ว":"List submitted","ส่วนสูง (ซม.)":"Height (cm)","หน้ากากครอบจมูก/ปาก":"Nasal/full-face mask","หน้ากากครอบจมูก/ปาก (รหัส ๓๐๑๓)":"Nasal/full-face mask (code 3013)","หมด {n} วัน":"{n} days left","หมดสัญญาแล้ว":"Contract expired","หมายเหตุ":"Remarks","หมายเหตุ / Pressure":"Remarks / Pressure","หมายเหตุ:":"Remarks:","หมายเหตุการขาย":"Sales remarks","หมายเหตุนัดหมาย":"Appointment remarks","หมายเหตุสำหรับ รพ.":"Remarks for hospital","หมายเหตุเพิ่มเติม (ไม่บังคับ)":"Additional remarks (optional)","หมายเหตุเพิ่มเติม...":"Additional remarks...","หมายเหตุแพทย์:":"Doctor's remarks:","หลักเกณฑ์การเบิกจ่าย CPAP — ประกันสังคม":"CPAP Reimbursement Criteria — Social Security","หลังบันทึกแล้ว PIN ใหม่จะใช้งานได้ทันที — แจ้งเจ้าหน้าที่เพื่อ login ด้วย PIN ใหม่":"After saving, the new PIN works immediately — tell staff to log in with the new PIN","หลายรายการ (เว้นบรรทัด)":"Multiple entries (one per line)","ห้องเต็ม":"Room full","ห้องเต็มแล้ว ไม่สามารถเพิ่มนัดได้ (เกิน capacity)":"Room is full, cannot add more appointments (over capacity)","อยู่ระหว่างทดลองกับ บริษัท สามเอ็น จำกัด":"On trial with 3N Co., Ltd.","อย่างน้อย 3 เดือน พร้อมเอกสารยืนยันจากเครื่อง":"At least 3 months, with confirmation documents from the device","ออกจากระบบ":"Log out","อังคาร":"Tuesday","อัตราการเบิกจ่าย":"Reimbursement rates","อัตราต่อไปนี้":"The following rates","อัตราที่สำนักงานประกันสังคมกำหนด — สถานพยาบาลเบิกได้":"Rates set by the Social Security Office — hospitals may claim","อัตราที่สำนักงานประกันสังคมกำหนด — สถานพยาบาลเบิกได้ไม่เกินอัตราต่อไปนี้":"Rates set by the Social Security Office — hospitals may claim up to the following rates","อัปเดต Status":"Update Status","อัปโหลดรูป":"Upload photo","อา":"Sun","อายุ":"Age","อายุ (ปี)":"Age (years)","อายุรแพทย์/กุมารแพทย์โรคระบบการหายใจและภาวะวิกฤตฯ สาขาประสาทวิทยา":"Internist/pediatrician in respiratory & critical care, neurology","อีเมล":"Email","อื่นๆ":"Other","อื่นๆ (พิมพ์เอง)":"Other (type in)","อุปกรณ์ชำรุด / ซ่อมบำรุง":"Equipment broken / under maintenance","อุปกรณ์ไม่พร้อม":"Equipment not ready","อ่านรูปไม่ได้":"Cannot read the image","อ่านไฟล์ไม่สำเร็จ":"Failed to read file","อ่านไฟล์ไม่ได้":"Cannot read file","เกิดข้อผิดพลาด:":"An error occurred:","เกินกำหนด {n} วัน!":"Overdue by {n} days!","เข้าสู่ระบบ":"Log in","เครื่อง":"Device","เครื่อง PAP + อุปกรณ์เสริม":"PAP device + accessories","เครื่อง PAP + อุปกรณ์เสริม (รหัส ๓๐๑๒)":"PAP device + accessories (code 3012)","เครื่องต้องมีข้อมูลการใช้งาน (Usage Data) ที่ตรวจสอบได้":"The device must have verifiable Usage Data","เครื่องทดลองที่":"Trial device no.","เครื่องที่":"Device no.","เครื่องที่ขอ":"Requested device","เงินสด":"Cash","เงินสด (Self Pay)":"Cash (Self Pay)","เงินสด/ประกัน":"Cash/Insurance","เงินสด/รวิส.:":"Cash/State Ent.:","เงื่อนไข CPAP":"CPAP Criteria","เงื่อนไขการต่ออายุ:":"Renewal conditions:","เงื่อนไขการเบิกจ่าย CPAP — ประกันสังคม":"CPAP Reimbursement Criteria — Social Security","เงื่อนไขข้อใดข้อหนึ่ง":"Any one of the conditions","เงื่อนไขผู้ป่วย":"Patient conditions","เงื่อนไขสำคัญ":"Key conditions","เงื่อนไขสำคัญที่ต้องปฏิบัติ":"Key conditions to follow","เจ้าหน้าที่ไม่พร้อม":"Staff not available","เฉพาะตัวเครื่องอัดอากาศแรงดันบวก (ไม่รวม Humidifier, ท่อลม, หน้ากาก, filter)":"PAP device only (excluding humidifier, tubing, mask, filter)","เฉพาะตัวเครื่องอัดอากาศแรงดันบวก ไม่รวม Humidifier, ท่อลม, หน้ากาก, filter":"PAP device only, excluding humidifier, tubing, mask, filter","เฉลี่ย":"Average","เฉลี่ยต่อ case":"Average per case","เชียงราย":"Chiang Rai","เชื่อมต่อระบบไม่ได้ ({n})":"Cannot connect to the system ({n})","เช่น 01/09/2569":"e.g. 01/09/2569","เช่น 081-234-5678":"e.g. 081-234-5678","เช่น 12345678":"e.g. 12345678","เช่น 38.6":"e.g. 38.6","เช่น 38.8":"e.g. 38.8","เช่น 45000":"e.g. 45000","เช่น APAP 6-12 cmH₂O":"e.g. APAP 6-12 cmH₂O","เช่น APAP 6-12 cmH₂O, ปรับ Auto, ใช้ได้ดี...":"e.g. APAP 6-12 cmH₂O, Auto adjust, doing well...","เช่น CPAP 9 cmH₂O, แนะนำลดน้ำหนัก...":"e.g. CPAP 9 cmH₂O, advised to lose weight...","เช่น น.ส.ดวงดี ดวงใจ":"e.g. Ms. Duangdee Duangjai","เช่น ผู้ป่วยติดธุระ / รพ.ขอเลื่อน...":"e.g. patient has other commitments / hospital requested reschedule...","เช่น ผู้ป่วยติดธุระ, รพ.ขอเลื่อน, ห้องเต็ม...":"e.g. patient has other commitments, hospital requested reschedule, room full...","เช่น ผู้ป่วยไม่สะดวก, อาการดีขึ้น, เปลี่ยนแผนการรักษา...":"e.g. patient unavailable, symptoms improved, treatment plan changed...","เช่น ส่งเครื่องแล้ว ผู้ป่วยใช้ได้ดี นัดเก็บเครื่อง...":"e.g. device delivered, patient doing well, schedule device pickup...","เช่น อายุรแพทย์โรคระบบการหายใจ":"e.g. Respiratory medicine internist","เดือน":"Month","เตรียมส่งมอบเครื่องทดลอง":"Prepare trial device for handover","เต็ม":"Full","เท่านั้น":"only","เบราว์เซอร์บล็อกหน้าต่างใหม่ — ระบบดาวน์โหลดไฟล์ให้แทน (ดูในโฟลเดอร์ดาวน์โหลด)":"The browser blocked the new window — the file was downloaded instead (check your Downloads folder)","เบอร์โทร":"Phone","เบอร์โทร (10 หลัก)":"Phone (10 digits)","เบอร์ไม่ครบ 10 หลัก":"Phone number is not 10 digits","เบอร์ไม่ครบ 10 หลัก ({n} หลัก)":"Phone number is not 10 digits ({n} digits)","เบิกตรง":"Direct billing","เปลี่ยน PIN":"Change PIN","เปลี่ยนรูป":"Change photo","เปลี่ยนเป็น Sleep Test":"Change to Sleep Test","เปลี่ยนเป็น Sleep Test + CPAP":"Change to Sleep Test + CPAP","เปิดดู":"Open","เปิดใช้งาน":"Active","เปิดได้ใน Excel / Google Sheets ทันที":"Opens right away in Excel / Google Sheets","เปิดไฟล์ไม่ได้ — ลองกด 'บันทึกไฟล์' แล้วเปิดจากเครื่องแทน":"Cannot open the file — try 'Save file' and open it from your device","เพิ่ม":"Add","เพิ่ม Sleep Technician":"Add Sleep Technician","เพิ่ม Tech":"Add Tech","เพิ่ม รพ.":"Add hospital","เพิ่มนัดหมาย —":"Add appointment —","เพิ่มผู้ป่วย":"Add patient","เพิ่มรายชื่อผู้ป่วย CPAP":"Add CPAP patient list","เพิ่มแพทย์":"Add doctor","เพิ่มโรงพยาบาลใหม่":"Add new hospital","เพื่อตั้งใหม่ (6 หลัก)":"to set a new one (6 digits)","เม.ย.":"Apr","เมนู":"Menu","เมษายน":"April","เมื่อแจ้งแล้วถือว่าผู้ประกันตนได้รับทราบและยอมรับเงื่อนไขแล้ว":"Once informed, the insured is deemed to have acknowledged and accepted the conditions","เริ่ม":"Start","เริ่มต้นใหม่ (ไม่นำเข้าข้อมูลเดิม)":"Start fresh (do not import old data)","เริ่มทดลอง":"Start trial","เลขที่ใบรับรอง / ประกาศนียบัตร":"Certificate / diploma number","เลขใบอนุญาตประกอบวิชาชีพ":"Professional license number","เลือก รพ. ที่เห็นรายงานนี้ได้":"Select hospitals that can see this report","เลือกบทบาทเพื่อเข้าใช้งานระบบ":"Select a role to access the system","เลือกวันใหม่พร้อมระบุเหตุผล":"Choose a new date and give a reason","เลือกสถานะ → กรอกข้อมูล → กดบันทึก จึงจะย้ายผู้ป่วยไปขั้นถัดไป":"Choose status → fill in data → press Save to move the patient to the next stage","เลือกแล้ว:":"Selected:","เลือกไฟล์ .json":"Choose .json file","เลือกไฟล์ Excel / CSV":"Choose Excel / CSV file","เลื่อน/ยกเลิก":"Reschedule/Cancel","เลื่อนนัด":"Reschedule","เลื่อนนัดหมาย":"Reschedule appointment","เลื่อนนัดหมายไปวันที่":"Reschedule appointment to","เลื่อนนัดโดย รพ.":"Rescheduled by hospital","เวร":"Shift","เวร ยืนยันแล้ว":"Shift confirmed","เวรรวม":"Total shifts","เว้นว่าง = ใช้ค่ามาตรฐาน (ประกันสังคม/เบิกกรมบัญชีกลาง 1,500 · อื่นๆ 2,000)":"Leave blank = use the standard rate (Social Security / Comptroller General 1,500 · others 2,000)","เสร็จ":"Done","เสาร์":"Saturday","เสี่ยงต่ำ":"Low risk","เสี่ยงปานกลาง":"Moderate risk","เสี่ยงสูง":"High risk","เหตุผล (ไม่บังคับ) เช่น ผู้ป่วยขอทดลองเพิ่ม":"Reason (optional), e.g. patient asked for a longer trial","เหตุผลการยกเลิก":"Cancellation reason","เหตุผลการเลื่อน (ไม่บังคับ)":"Reschedule reason (optional)","เหตุผลการเลื่อนนัด":"Reschedule reason","เหตุผลที่ยกเลิก เช่น ผู้ป่วยไม่สะดวก / ซื้อกับบริษัทอื่น":"Reason for cancelling, e.g. patient unavailable / bought from another company","เหตุผลยกเลิก":"Cancellation reason","เหตุผลยกเลิก:":"Cancellation reason:","เหตุสุดวิสัย: ไฟฟ้ากระชาก น้ำท่วม ฟ้าผ่า อัคคีภัย":"Force majeure: power surge, flood, lightning, fire","เหลือ {n} วัน":"{n} days left","เหลือ {n} วัน ({n} วัน)":"{n} days left ({n} days)","แกะ ดัดแปลง หรือซ่อมโดยผู้ไม่ได้รับอนุญาต":"Tampering, modification or repair by unauthorized persons","แก้ค่าตรวจ":"Edit rates","แก้ชื่อ":"Edit name","แก้ราคา PSG":"Edit PSG price","แก้ไข":"Edit","แก้ไข Sleep Report":"Edit Sleep Report","แก้ไขข้อมูล Sleep Technician":"Edit Sleep Technician information","แก้ไขข้อมูลนัดหมาย":"Edit appointment information","แก้ไขข้อมูลแพทย์":"Edit doctor information","แจ้งเตือน":"Notifications","แทนที่ทั้งหมด":"Replace all","แนบผลการทดลองรุ่นที่":"Attach trial result for model no.","แนบแล้ว ✓ — พยาบาลสามารถ Print ได้":"Attached ✓ — nurses can print it","แนบแล้ว ✓ — รพ. สามารถ Print ได้":"Attached ✓ — the hospital can print it","แนบไฟล์ PDF รายงาน":"Attach report PDF","แนบไฟล์แล้ว ✓ รพ. สามารถเปิดและปริ้นท์ได้":"File attached ✓ the hospital can open and print it","แนวโน้มรายเดือน ปี":"Monthly trend, year","แนะนำ BiPAP Therapy":"Recommend BiPAP therapy","แนะนำ CPAP Therapy":"Recommend CPAP therapy","แนะนำปรับพฤติกรรม":"Recommend behavioral changes","แนะนำผ่าตัด":"Recommend surgery","แนะนำลดน้ำหนัก":"Recommend weight loss","แบ่งเป็น Sleep Test และ CPAP-only":"Split into Sleep Test and CPAP-only","แปลงข้อความ":"Convert text","แพทย์":"Doctor","แพทย์ผู้อ่านผล":"Reading doctor","แพทย์ผู้เชี่ยวชาญโสต ศอ นาสิก อายุรแพทย์สาขาประสาทวิทยา":"ENT specialist, internist in neurology","แพทย์มีคำสั่งให้ตรวจการนอนหลับ (PSG)":"Doctor ordered a sleep test (PSG)","แพทย์อ่านผล (รอบ 26-25)":"Doctors' readings (cycle 26-25)","แมลง ฝุ่น หรือสิ่งแปลกปลอมเข้าเครื่อง":"Insects, dust or foreign objects entering the device","แยกตาม รพ.":"By hospital","แรงดัน / Pressure / หมายเหตุ":"Pressure / Remarks","แรงดัน/หมายเหตุ":"Pressure/Remarks","และผ่านการทดลองใช้เครื่อง PAP เฉลี่ยอย่างน้อย":"and has completed a PAP trial averaging at least","และอีก":"and","แสดงการ assign tech ต่อ รพ. รายวัน":"Shows daily tech assignment per hospital","แสดงหลักฐานยืนยันตัวตนทุกครั้งที่นำเครื่องเข้ารับบริการ":"Show proof of identity every time the device is brought in for service","โทร":"Call","โทร {n}":"Call {n}","โทร ★":"Call ★","โรค":"Disease","โรค DM":"DM","โรค DM, HT":"DM, HT","โรค DM, HT (ไม่บังคับ)":"DM, HT (optional)","โรค:":"Disease:","โรคประจำตัว":"Underlying disease","โรคประจำตัว:":"Underlying disease:","โรคประจำตัว: {n}":"Underlying disease: {n}","โรงพยาบาล":"Hospital","โรงพยาบาล *":"Hospital *","โรงพยาบาลในระบบ (":"Hospitals in the system (","โหลดไฟล์ .json ที่ export ไว้":"Load the exported .json file","โอนสิทธิ์ให้บุคคลอื่น (การรับประกันเป็นสิทธิ์เฉพาะตัวผู้ป่วย)":"Transfer of rights to others (warranty is personal to the patient)","โอนสิทธิ์ให้บุคคลอื่น (สิทธิ์เฉพาะตัวผู้ป่วย)":"Transfer of rights to others (rights are personal to the patient)","โอเวอร์บรุ๊ค":"Overbrook","ใช่":"Yes","ใช่ หรือ ไม่ใช่":"Yes or No","ใช้งาน":"Active","ใช้งานอุปกรณ์ตามมาตรฐานผู้ผลิตเท่านั้น":"Use only manufacturer-standard accessories","ใช้อุปกรณ์ไม่ได้มาตรฐานผู้ผลิต หรือผิดวัตถุประสงค์":"Using non-standard accessories or misuse","ใช้อุปกรณ์ไม่ได้มาตรฐานผู้ผลิต หรือใช้งานผิดวัตถุประสงค์":"Using non-standard accessories or using for the wrong purpose","ใช้เครื่องเฉลี่ย":"Average device use","ใน {n} รพ.":"in {n} hospitals","ในเครื่องแรก":"On the first device","ใบอนุญาต":"License","ใบเสนอราคา":"Quotation","ไฟล์ PDF ใหญ่เกิน 3 MB":"PDF file is larger than 3 MB","ไฟล์ผลทดลองที่แนบ":"Attached trial result files","ไฟล์สัญญา":"Contract file","ไฟล์ใหญ่เกินไป":"File too large","ไฟล์ไม่ถูกต้อง":"Invalid file","ไฟล์ไม่ถูกต้อง กรุณาใช้ไฟล์ที่ export จากระบบนี้เท่านั้น":"Invalid file — please use a file exported from this system only","ไม่ครอบคลุม":"Not covered","ไม่จำเป็นต้องรักษา":"Treatment not necessary","ไม่พบ \"":"Not found \"","ไม่พบข้อมูล — ตรวจสอบว่าข้อความมีรหัส HN (เลข) ชื่อ และโทรศัพท์":"Nothing found — check that the text contains the HN (number), name and phone","ไม่พบผู้ป่วย":"Patient not found","ไม่พบผู้ป่วยที่ค้นหา \"":"No patient found for \"","ไม่พบแพทย์":"No doctor found","ไม่พบโรงพยาบาล":"No hospital found","ไม่มี PIN":"No PIN","ไม่มี Sleep Tech ปฏิบัติงาน":"No Sleep Tech on duty","ไม่มี Tech":"No Tech","ไม่มีการแจ้งเตือน":"No notifications","ไม่มีนัดวันนี้":"No appointments today","ไม่มีผู้ป่วยกำลังทดลอง":"No patients currently on trial","ไม่มีผู้ป่วยที่ซื้อกับบริษัทอื่น":"No patients bought from other companies","ไม่มีผู้ป่วยรอซื้อเครื่อง":"No patients awaiting device purchase","ไม่มีผู้ป่วยรอทดลอง":"No patients awaiting trial","ไม่มีรายการขายในช่วงเวลานี้":"No sales in this period","ไม่มีเจ้าหน้าที่เฝ้าติดตาม":"No staff monitoring","ไม่ยกเลิก":"Do not cancel","ไม่รวม":"Excluded","ไม่ระบุ":"Not specified","ไม่ระบุชื่อ":"Unnamed","ไม่เกิน":"Not more than","ไม่ใช่":"No","ไม่ใช้ยา":"No medication","— กดวันที่ต้องการด้านล่าง":"— tap the desired date below","— ปิดรับนัดแล้ว":"— booking closed","— รับเครื่องแล้วกด \"เริ่มทดลอง\"":"— after receiving the device, press \"Start trial\"","— เลือก Mask —":"— Select mask —","— เลือก รพ. —":"— Select hospital —","— เลือกชื่อ Sales —":"— Select Sales person —","— เลือกรุ่น CPAP/BiPAP —":"— Select CPAP/BiPAP model —","— เลือกรุ่น Mask —":"— Select mask model —","— เลือกรุ่น —":"— Select model —","— เลือกรุ่นที่ซื้อ —":"— Select model purchased —","— เลือกสิทธิ์ —":"— Select coverage —","• {n}/{n}/{n}: มีแล้ว {n} ราย + นำเข้า {n} ราย = {n} ราย (cap {n})":"• {n}/{n}/{n}: {n} existing + {n} imported = {n} (cap {n})","≥ 4 ชม./วัน ≥ 70% ของระยะเวลา":"≥ 4 hrs/day on ≥ 70% of the period","▲ ปิด":"▲ Close","▼ กรอกข้อมูลการซื้อ":"▼ Enter purchase information","◀ ย้อนกลับไป \"กำลังทดลอง\"":"◀ Back to \"On trial\"","◀ ย้อนกลับไป \"รอซื้อเครื่อง\"":"◀ Back to \"Awaiting device purchase\"","◀ ย้อนกลับไป กำลังทดลอง":"◀ Back to On trial","◀ ย้อนกลับไป รอซื้อเครื่อง":"◀ Back to Awaiting device purchase","◀ ย้อนกลับไป รอทดลอง":"◀ Back to Awaiting trial","⚠ Admin เท่านั้น: เพิ่มนัดเกิน capacity":"⚠ Admin only: add appointment over capacity","⚠ บางรายการไม่สมบูรณ์":"⚠ Some entries are incomplete","✓ ซื้อแล้ว:":"✓ Purchased:","✓ นัดแล้ว":"✓ Booked","✓ บันทึกแล้ว":"✓ Saved","❌ เกิดข้อผิดพลาด:":"❌ An error occurred:","❌ ไม่พบข้อมูลในไฟล์ กรุณาตรวจสอบ format":"❌ No data found in the file, please check the format","🏥 CPAP-only — ไม่ทำ Sleep Test":"🏥 CPAP-only — no Sleep Test","🏥 โรงพยาบาล ({n})":"🏥 Hospitals ({n})","👤 เจ้าหน้าที่ 3N":"👤 3N Staff","💬 ข้อความถึง รพ. (แสดงในหน้าสถานะของ รพ.)":"💬 Message to hospital (shown on the hospital's status page)","💰 ค่าอ่านผล (สิทธิ์:":"💰 Reading fee (coverage:","📅 วันกำหนดคืนเครื่อง":"📅 Device return due date","📅 วันคืนเครื่อง":"📅 Device return date","📅 วันที่อ่านผล":"📅 Reading date","📅 วันที่เริ่มทดลอง":"📅 Trial start date","📅 วันนัดรับเครื่อง (หลังติดต่อผู้ป่วยแล้ว)":"📅 Device pickup date (after contacting the patient)","📅 วันหมดสัญญา":"📅 Contract end date","📅 วันเริ่มทดลอง":"📅 Trial start date","📅 วันเริ่มสัญญา":"📅 Contract start date","📊 รายงานเครื่องทดลอง (Trial Report)":"📊 Trial device report (Trial Report)","📋 เงื่อนไขการต่ออายุ (ข้อ ๒ ในตาราง)":"📋 Renewal conditions (item 2 in the table)","📎 แนบผลการทดลองให้ รพ. (PDF / JPG / PNG)":"📎 Attach trial results for the hospital (PDF / JPG / PNG)","🛌 Sleep Test + CPAP (ปกติ)":"🛌 Sleep Test + CPAP (regular)","🩺 ผล Sleep Report (แนบเพื่อให้พยาบาล Print)":"🩺 Sleep Report result (attach so nurses can print)","บันทึกบน Cloud แล้ว {n}":"Saved to Cloud {n}","เริ่มต้นใหม่จะสร้างรายชื่อ รพ. และค่าเริ่มต้น โดยไม่มีนัดหมายเดิม · ข้อมูลเก่าในเบราว์เซอร์และไฟล์ Backup ยังอยู่ ไม่ถูกลบ":"Starting fresh creates the hospital list and default settings with no previous appointments · Old data in the browser and your Backup file are kept and not deleted","ราย ยังไม่ซื้อเครื่อง":"cases have not bought a device yet","ค่าอ่านผลรอบตัดบัญชี 26-25":"Reading fees, billing cycle 26–25","รอบ:":"Cycle:","สถิติแพทย์อ่านผล (ช่วง":"Doctor reading statistics (period","แห่ง)":"hospitals)","ℹ️ ค่าอ่านผลที่บันทึกใน Sleep Report แล้วจะไม่เปลี่ยนย้อนหลัง · ถ้าแก้ชื่อแพทย์ รายงานเก่าจะยังแสดงชื่อเดิม แนะนำให้ \"ปิดใช้งาน\" แทนการลบ":"ℹ️ Reading fees already saved in a Sleep Report will not change retroactively · If you rename a doctor, old reports keep the old name — deactivate instead of deleting","เก็บอย่างปลอดภัยบน Cloud — กด \"เปลี่ยน PIN\" เพื่อตั้งใหม่ (6 หลัก)":"Stored securely on Cloud — press \"Change PIN\" to set a new one (6 digits)","ต้องการดำเนินการอะไร?":"What would you like to do?","ฟังผลแล้ว — นัดทดลอง CPAP?":"Results received — schedule a CPAP trial?","ลบ \"{n}\" ออกจากระบบ?":"Delete \"{n}\" from the system?","ลบ \"{n}\" ออกจากรายชื่อ Sales?":"Remove \"{n}\" from the Sales list?","ลบ \"{n}\" ออกจากรายชื่อ?":"Remove \"{n}\" from the list?","ลบรายการที่นำเข้าล่าสุด {n} รายการ?":"Delete the {n} most recently imported entries?","ดาวน์โหลด Template.csv":"Download Template.csv",".xlsx, .xls (Excel) และ .csv":".xlsx, .xls (Excel) and .csv","ค่ากรองอากาศ (Filter), กระดาษกรอง และแผ่นกรองฟองน้ำ รวมอยู่ในค่าบริการของสถานพยาบาลแล้ว ไม่เบิกแยก":"The cost of air filters, filter paper and foam filters is already included in the hospital's service fee and is not claimed separately","เป็นเครื่องอัดอากาศแรงดันบวก ระดับแรงดัน 1 ระดับ (CPAP) หรือ 2 ระดับ (BiPAP) หรือแบบอัตโนมัติ (Auto)":"A positive airway pressure device with 1 pressure level (CPAP), 2 levels (BiPAP) or automatic (Auto)","เป็นเครื่องอัดอากาศแรงดันบวก ระดับแรงดัน 1 ระดับ (CPAP) หรือ 2 ระดับ (BiPAP) หรือแบบอัตโนมัติ (Auto CPAP/APAP)":"A positive airway pressure device with 1 pressure level (CPAP), 2 levels (BiPAP) or automatic (Auto CPAP/APAP)","ใช้เครื่องเฉลี่ย ≥ 4 ชม./วัน ≥ 70% ของระยะเวลา อย่างน้อย 3 เดือน พร้อมเอกสารยืนยัน (ข้อ ๒ ในตาราง)":"Average use ≥ 4 hrs/day on ≥ 70% of the period for at least 3 months, with confirming documents (item 2 in the table)","ฐานข้อมูลราคา":"Price Database","ฐานข้อมูลราคา — ราคาที่เสนอและช่วงเวลามีผล":"Price Database — Quoted Prices & Validity","เพิ่มราคา":"Add price","แก้ไขราคาที่เสนอ":"Edit quoted price","เพิ่มราคาที่เสนอ":"Add quoted price","ราคาที่เสนอลูกค้า พร้อมช่วงเวลาที่มีผล":"Price quoted to the customer, with validity period","โรงพยาบาล / ลูกค้า":"Hospital / Customer","— ลูกค้าอื่น (พิมพ์ชื่อด้านล่าง) —":"— Other customer (type name below) —","ชื่อลูกค้า":"Customer name","หมวดสินค้า":"Category","รายการสินค้า / บริการ":"Product / Service","ยี่ห้อ / รุ่น":"Brand / Model","เลขที่ใบเสนอราคา":"Quotation no.","ราคาที่เสนอ (บาท)":"Quoted price (THB)","ราคาที่เสนอ":"Quoted price","หน่วย":"Unit","วันที่เริ่มมีผล (Effective)":"Effective date","วันที่สิ้นสุด (End) — เว้นว่าง = ไม่มีกำหนด":"End date — blank = no end","เริ่มมีผล":"Effective","สิ้นสุด":"End","ไม่มีกำหนด":"No end date","ใช้งานอยู่":"Active","ยังไม่เริ่มมีผล":"Not yet effective","สิ้นสุดแล้ว":"Expired","ทุกโรงพยาบาล":"All hospitals","ทุกสถานะ":"All statuses","ลูกค้าอื่น":"Other customers","ส่งออก CSV":"Export CSV","ลบรายการราคา?":"Delete price entry?","ยังไม่มีข้อมูลราคา — กด \"เพิ่มราคา\" เพื่อเริ่มบันทึก":"No price data yet — press \"Add price\" to start","ค้นหา รพ. / สินค้า / เลขที่ใบเสนอราคา":"Search hospital / product / quotation no.","ต่อ case":"per case","ต่อชิ้น":"per piece","ต่อชุด":"per set","ต่อเดือน":"per month","ต่อปี":"per year","หน้ากาก (Mask)":"Mask","อุปกรณ์เสริม / อะไหล่":"Accessories / Spare parts","ค่าบริการ / Service":"Service fee","เมื่อเพิ่มราคาใหม่ของรายการเดิม ระบบจะตั้งวันสิ้นสุดให้ราคาเก่าอัตโนมัติ (วันก่อนวันเริ่มมีผลของราคาใหม่) · ข้อมูลนี้เห็นเฉพาะเจ้าหน้าที่ 3N ไม่แสดงให้ รพ.":"When you add a new price for an existing item, the old price is automatically ended the day before the new effective date · Visible to 3N staff only, not shown to hospitals","ถ้าราคานี้หมดอายุแล้ว แนะนำให้เก็บไว้เป็นประวัติ — ตั้งวันสิ้นสุดแทนการลบ":"If this price has expired, keep it as history — set an end date instead of deleting","กรุณาเลือกวันที่เริ่มมีผล (Effective date)":"Please select the effective date","กรุณากรอกราคาเป็นตัวเลข":"Please enter the price as a number","กรุณากรอกชื่อรายการสินค้า/บริการ":"Please enter the product/service name","กรุณาเลือก รพ. หรือระบุชื่อลูกค้า":"Please select a hospital or enter a customer name","วันสิ้นสุดต้องไม่ก่อนวันเริ่มมีผล":"End date cannot be before the effective date","ใกล้หมด ({n} วัน)":"Expiring soon ({n} days)","CPAP Specification — สเปกเครื่องและใบอนุญาต":"CPAP Specification — Device Specs & Licenses","เพิ่มสินค้า":"Add product","แก้ไขข้อมูลสินค้า":"Edit product","ค้นหาชื่อ / รหัส / เลขใบอนุญาต":"Search name / code / license no.","ยังไม่มีใบอนุญาต":"No license yet","หมดอายุแล้ว":"Expired","ยังไม่หมดอายุ":"Valid","เลิกจำหน่าย":"Discontinued","สเปกเครื่อง":"Device specifications","ใบอนุญาต / เอกสาร":"Licenses / Documents","แบรนด์":"Brand","ประเภท":"Type","รหัสสินค้า":"Product code","ชื่อสินค้า":"Product name","รุ่น / Model":"Model","คำอธิบายสั้น":"Short description","ใช้หัวข้อมาตรฐาน":"Use standard fields","+ เพิ่มหัวข้อ":"+ Add field","หัวข้อ":"Field","ค่า / รายละเอียด":"Value / details","รายละเอียดเพิ่มเติม":"Additional details","เปิดการใช้งานอยู่":"Active","เลือกรูป":"Choose photo","ประเภทเอกสาร":"Document type","เลขที่ใบอนุญาต / ทะเบียน":"License / registration no.","วันที่ออก":"Issued date","วันหมดอายุ":"Expiry date","ผู้รับอนุญาต / หมายเหตุ":"License holder / note","+ เพิ่มใบอนุญาต / เอกสาร":"+ Add license / document","เปิดไฟล์":"Open file","ลบสินค้านี้?":"Delete this product?","ยังไม่มีข้อมูล":"No data yet","เครื่อง CPAP":"CPAP device","เครื่อง Auto CPAP (APAP)":"Auto CPAP (APAP) device","เครื่อง BiPAP / BiLevel":"BiPAP / BiLevel device","เครื่อง BiPAP ST / ASV":"BiPAP ST / ASV device","เครื่องเดินทาง (Travel)":"Travel device","Humidifier / ท่อ":"Humidifier / Tubing","ใบอนุญาต อย. (นำเข้า/ผลิต)":"FDA Thailand license (import/manufacture)","ใบอนุญาตขาย / ใบรับแจ้ง อย.":"FDA Thailand sales license / notification","คู่มือ / Brochure":"Manual / Brochure","ช่วงแรงดัน (cmH₂O)":"Pressure range (cmH₂O)","ระดับเสียง (dBA)":"Noise level (dBA)","น้ำหนัก":"Weight","ขนาด (กว้าง×ยาว×สูง)":"Dimensions (W×L×H)","การเชื่อมต่อ (Bluetooth / 4G / SD)":"Connectivity (Bluetooth / 4G / SD)","หมดใน {n} วัน":"Expires in {n} days","ถ้าเลิกจำหน่ายแล้ว แนะนำให้ติ๊ก \"เปิดการใช้งานอยู่\" ออกแทนการลบ":"If discontinued, untick \"Active\" instead of deleting","PIN ใหม่ (อย่างน้อย 6 ตัว)":"New PIN (at least 6 characters)","PIN ต้องยาวอย่างน้อย 6 ตัว":"PIN must be at least 6 characters","ยังไม่ได้กรอก PIN ใหม่":"No new PIN entered"};
const EN_PATTERNS = Object.keys(EN_DICT).filter(k=>k.includes("{n}")).map(k=>{
  const parts = k.split("{n}").map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  return { re:new RegExp("^"+parts.join("(.+?)")+"$"), en:EN_DICT[k] };
});
const TH_MONTHS = [["กุมภาพันธ์","February"],["พฤศจิกายน","November"],["กรกฎาคม","July"],["กันยายน","September"],["พฤษภาคม","May"],["มิถุนายน","June"],["มกราคม","January"],["มีนาคม","March"],["เมษายน","April"],["สิงหาคม","August"],["ตุลาคม","October"],["ธันวาคม","December"],["ม.ค.","Jan"],["ก.พ.","Feb"],["มี.ค.","Mar"],["เม.ย.","Apr"],["พ.ค.","May"],["มิ.ย.","Jun"],["ก.ค.","Jul"],["ส.ค.","Aug"],["ก.ย.","Sep"],["ต.ค.","Oct"],["พ.ย.","Nov"],["ธ.ค.","Dec"]];
function lookupTH(core) {
  let out = EN_DICT[core];
  if(out!==undefined) return out;
  for(const p of EN_PATTERNS) { const r = core.match(p.re); if(r){ let i=1; return p.en.replace(/\{n\}/g,()=>r[i++]); } }
  return undefined;
}
function translateTH(str) {
  if(!/[\u0e00-\u0e7f]/.test(str)) return str;
  const m = str.match(/^(\s*)([\s\S]*?)(\s*)$/); const core = m[2].replace(/\s+/g," ");
  let out = lookupTH(core);
  if(out===undefined) {                       // ลองตัดเครื่องหมายหน้า/หลังข้อความ เช่น "กรุงเทพฯ ·" "ชื่อเล่น:"
    const q = core.match(/^([·•\s]*)(.*?)([\s·:)(\-–]*)$/);
    if(q && q[2]) { const t = lookupTH(q[2]); if(t!==undefined) out = q[1]+t+q[3]; }
  }
  if(out===undefined) {                       // เดือน/ปี พ.ศ. → เดือนอังกฤษ/ค.ศ.
    let t = core; TH_MONTHS.forEach(([a,b])=>{ t = t.split(a).join(b); });
    t = t.replace(/\b(25\d\d)\b/g,(x,y)=>String(Number(y)-543));
    if(!/[\u0e00-\u0e7f]/.test(t) && t!==core) out = t;
  }
  return out===undefined ? str : m[1]+out+m[3];
}
function installTranslator() {
  const tNodes = new Map();   // textNode -> {orig, tr}
  const aNodes = new Map();   // element -> {attr: {orig, tr}}
  const ATTRS = ["placeholder","title","aria-label"];
  const doText = (n) => {
    const rec = tNodes.get(n);
    if(rec && n.nodeValue===rec.tr) return;
    const tr = translateTH(n.nodeValue);
    if(tr!==n.nodeValue) { tNodes.set(n,{ orig:n.nodeValue, tr }); n.nodeValue = tr; } else if(rec) tNodes.delete(n);
  };
  const doEl = (el) => {
    for(const a of ATTRS) {
      const v = el.getAttribute?.(a); if(!v) continue;
      const rec = aNodes.get(el)?.[a]; if(rec && v===rec.tr) continue;
      const tr = translateTH(v);
      if(tr!==v) { const o = aNodes.get(el) || {}; o[a] = { orig:v, tr }; aNodes.set(el,o); el.setAttribute(a,tr); }
    }
  };
  const walk = (root) => {
    if(root.nodeType===3) { doText(root); return; }
    if(root.nodeType!==1) return;
    if(root.tagName==="SCRIPT"||root.tagName==="STYLE") return;
    doEl(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    let n; while((n = tw.nextNode())) { if(n.nodeType===3) { if(n.parentNode && !["SCRIPT","STYLE"].includes(n.parentNode.tagName)) doText(n); } else doEl(n); }
  };
  const obs = new MutationObserver(recs => {
    obs.disconnect();
    try { for(const r of recs) {
      if(r.type==="characterData") doText(r.target);
      else if(r.type==="attributes") doEl(r.target);
      else r.addedNodes.forEach(walk);
    } } finally { obs.observe(document.body,{ childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:ATTRS }); }
  });
  walk(document.body);
  obs.observe(document.body,{ childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:ATTRS });
  return () => {
    obs.disconnect();
    tNodes.forEach((rec,n)=>{ if(n.isConnected && n.nodeValue===rec.tr) n.nodeValue = rec.orig; });
    aNodes.forEach((o,el)=>{ if(el.isConnected) for(const a in o) if(el.getAttribute(a)===o[a].tr) el.setAttribute(a,o[a].orig); });
  };
}

export default function App() {
  // ── Load Google Fonts safely after mount ──
  useEffect(() => {
    const link = document.createElement("link");
    link.rel  = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(link);
    // Tabler Icons (ไอคอนเมนู/ปุ่ม) — โหลดเสมอเพื่อไม่ให้ไอคอนเป็นช่องว่าง
    const icons = document.createElement("link");
    icons.rel  = "stylesheet";
    icons.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css";
    document.head.appendChild(icons);
    // Global polish — เงา, transition, scrollbar, focus ring
    const st = document.createElement("style");
    st.setAttribute("data-3n-theme","1");
    st.textContent = `
      html,body{ -webkit-font-smoothing:antialiased; -moz-osx-font-smoothing:grayscale; text-rendering:optimizeLegibility; }
      body{ background:#f6f4fb; }
      *{ scrollbar-width:thin; scrollbar-color:#cbd5e1 transparent; }
      *::-webkit-scrollbar{ width:8px; height:8px; }
      *::-webkit-scrollbar-thumb{ background:#cbd5e1; border-radius:8px; border:2px solid transparent; background-clip:content-box; }
      *::-webkit-scrollbar-thumb:hover{ background:#94a3b8; background-clip:content-box; border:2px solid transparent; }
      button{ transition:transform .12s ease, box-shadow .15s ease, filter .15s ease, background-color .15s ease, border-color .15s ease; }
      button:not(:disabled):hover{ filter:brightness(1.05); box-shadow:0 4px 14px rgba(15,23,42,.10); }
      button:not(:disabled):active{ transform:translateY(1px) scale(.985); box-shadow:none; }
      input,select,textarea{ transition:border-color .15s ease, box-shadow .15s ease; }
      input:focus,select:focus,textarea:focus{ border-color:#7c3aed !important; box-shadow:0 0 0 3px rgba(124,58,237,.16) !important; outline:none; }
      div[style*="border-radius: 12px"][style*="border"],div[style*="border-radius: 14px"][style*="border"],div[style*="border-radius: 16px"][style*="border"],div[style*="border-radius: 18px"]{
        box-shadow:0 1px 2px rgba(15,23,42,.04),0 6px 18px -6px rgba(15,23,42,.08);
      }
      div[style*="border-radius: 14px"][style*="border"]:hover,div[style*="border-radius: 16px"][style*="border"]:hover{ box-shadow:0 2px 4px rgba(15,23,42,.05),0 12px 28px -8px rgba(15,23,42,.14); }
      ::selection{ background:rgba(124,58,237,.2); }
    `;
    document.head.appendChild(st);
    return () => { try { document.head.removeChild(link); document.head.removeChild(icons); document.head.removeChild(st); } catch(e) {} };
  }, []);

  // ── Load from localStorage on first render ──
  const saved = null;                       // โหมด Cloud: ไม่อ่านข้อมูลจากเบราว์เซอร์อีก
  const localData = loadSavedData();        // เก็บไว้เฉพาะเพื่อ "นำเข้าข้อมูลเดิมเข้า Cloud"

  const [user,setUser]           = useState(null);
  const [tab,setTab]             = useState("summary");
  const [lang,setLang]           = useState(()=>{ try{ return localStorage.getItem("3n_lang")||"th"; }catch(e){ return "th"; } });
  const changeLang = l => { setLang(l); try{ localStorage.setItem("3n_lang",l); }catch(e){} };
  useEffect(()=>{ if(lang!=="en") return; return installTranslator(); }, [lang]);
  const EN_TAB = { dashboard:"Dashboard", summary:"Monthly Calendar", search:"Patient Search", cpapinfo:"CPAP Criteria", cpapsales:"CPAP Sales", report:"Reports", sales:"Sales Report 3N", schedule:"Tech Schedule", techcal:"Tech Calendar", hospitals:"Hospitals", techs:"Sleep Technicians", doctors:"Doctor Management", prices:"Price Database", cpapspec:"CPAP Specification", staffpins:"PIN Settings" };
  const EN_TITLE = { dashboard:"Dashboard — 3N Sleep Care Overview", summary:"Monthly Appointment Calendar", search:"Patient Search", cpapinfo:"CPAP Reimbursement Criteria — Social Security", cpapsales:"CPAP Sales — Patient List", report:"Summary Reports", sales:"Sales Report 3N", schedule:"Sleep Tech Schedule", techcal:"Sleep Technician Calendar", hospitals:"Hospital Management", techs:"Sleep Technician Management", doctors:"Doctor Profiles & Reading Fees", prices:"Price Database — Quoted Prices & Validity", cpapspec:"CPAP Specification — Device Specs & Licenses", staffpins:"Staff PIN Settings" };
  const [appts,setAppts]         = useState(saved?.appts      || []);
  const [hospitals,setHospitals] = useState((saved?.hospitals || INIT_HOSPITALS).map(h=>({pin:"",...h})));
  const [techs,setTechs]         = useState(saved?.techs      || INIT_TECHS);
  const [assignments,setAssign]  = useState(saved?.assignments|| SAMPLE_ASSIGNMENTS);
  const [checkins,setCheckins]   = useState(saved?.checkins   || SAMPLE_CHECKINS);
  const [dayBlocks,setDayBlocks]           = useState(saved?.dayBlocks        || {});
  const [doctors,setDoctors]             = useState(saved?.doctors          || INIT_DOCTORS);
  const [priceList,setPriceList]         = useState(saved?.priceList        || []);
  const [cpapProducts,setCpapProducts]   = useState(saved?.cpapProducts    || []);
  const [companyHolidays,setCompanyHolidays] = useState(saved?.companyHolidays || []);
  const [techRates,setTechRates] = useState(saved?.techRates  || {});
  const [salesList,setSalesList] = useState(saved?.salesList  || INIT_SALES);
  const [staffPins, setStaffPins] = useState({ admin:"", tech:"", sales:"" });
  const [lastSaved, setLastSaved]= useState(saved ? new Date().toISOString() : null);

  // โหลด SheetJS สำหรับ Excel import
  useEffect(()=>{
    if(!window._XLSX) {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
      s.onload = () => { window._XLSX = window.XLSX; };
      document.head.appendChild(s);
    }
  }, []);

  // ── useRef เก็บค่าล่าสุดทุก state เพื่อแก้ stale closure ใน saveToLocal ──
  const stateRef = useRef({});
  stateRef.current = { appts, hospitals, techs, assignments, checkins, dayBlocks, companyHolidays, techRates, salesList, staffPins, doctors, priceList, cpapProducts };
  DOCTORS_ALL = doctors; DOCTORS.length = 0; doctors.filter(d=>d.active!==false).forEach(d=>DOCTORS.push(d));

  // ── Auto-save to localStorage on every state change ──
  const userRef = useRef(null);
  userRef.current = user;
  const [syncState, setSyncState] = useState({ status:"idle", err:"" });
  const [cloudEmpty, setCloudEmpty] = useState(false);
  useEffect(()=>{ _sb.onStatus = (st, err) => { setSyncState({ status:st, err:err||"" }); if(st==="saved") setLastSaved(new Date().toISOString()); }; return ()=>{ _sb.onStatus=null; }; }, []);

  // ── บันทึกขึ้น Cloud: ส่งเฉพาะรายการที่เปลี่ยน ──
  const saveToLocal = (patch) => {
    const role = userRef.current?.role; if(!role || !_sb.session) return;
    if(patch.appts)     sbEnqueue(()=>sbSyncAppts(patch.appts, role));
    if(patch.hospitals && role==="admin") {
      const prevH = stateRef.current.hospitals || [];
      patch.hospitals.forEach(h=>{
        const prev = prevH.find(x=>x.id===h.id);
        const isNew = !_sb.synced.hospitals[h.id];
        if(h.pin && h.pin!==(prev?.pin)) sbEnqueue(()=>sbSetPin({ role:"hospital", hospId:h.id, name:h.name }, h.pin));
        else if(isNew) sbEnqueue(()=>sbSetPin({ role:"hospital", hospId:h.id, name:h.name }, h.pin||"3n2569").catch(()=>{}));
      });
      sbEnqueue(()=>sbSyncHospitals(patch.hospitals, role));
    }
    SETTING_KEYS.forEach(k=>{ if(patch[k]!==undefined) sbEnqueue(()=>sbSyncSetting(k, patch[k], role)); });
    if(patch.staffPins && role==="admin") {
      const prevP = stateRef.current.staffPins || {};
      ["admin","tech","sales"].forEach(r=>{ const v = patch.staffPins[r]; if(v && v!==prevP[r]) sbEnqueue(()=>sbSetPin({ role:r, name:INIT_USERS.find(u=>u.id===r)?.name }, v)); });
    }
  };

  // wrap setters to also persist — ส่งแค่ key ที่เปลี่ยน saveToLocal จะ merge กับ stateRef เอง
  const setApptsSave   = (fn) => { setAppts(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ appts:next }); return next; }); };
  const setHospsSave   = (fn) => { setHospitals(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ hospitals:next }); return next; }); };
  const setTechsSave   = (fn) => { setTechs(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ techs:next }); return next; }); };
  const setAssignSave  = (fn) => { setAssign(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ assignments:next }); return next; }); };
  const setCheckinSave = (fn) => { setCheckins(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ checkins:next }); return next; }); };
  const setProductsSave = (fn) => { setCpapProducts(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ cpapProducts:next }); return next; }); };
  const setPricesSave = (fn) => { setPriceList(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ priceList:next }); return next; }); };
  const setDoctorsSave = (fn) => { setDoctors(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ doctors:next }); return next; }); };
  const setBlocksSave  = (fn) => { setDayBlocks(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ dayBlocks:next }); return next; }); };
  const setRatesSave   = (fn) => { setTechRates(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ techRates:next }); return next; }); };
  const setSalesSave   = (fn) => { setSalesList(prev => { const next = typeof fn==="function"?fn(prev):fn; saveToLocal({ salesList:next }); return next; }); };

  // ── Import handler ──
  const handleImport = (data) => {
    const norm = {
      appts: data.appts || [],
      hospitals: (data.hospitals || INIT_HOSPITALS).map(h=>({pin:"",...h})),
      techs: data.techs || INIT_TECHS,
      assignments: data.assignments || {},
      checkins: data.checkins || {},
      dayBlocks: data.dayBlocks || {},
      companyHolidays: data.companyHolidays || [],
      techRates: data.techRates || {},
      salesList: data.salesList || INIT_SALES,
      doctors: data.doctors || INIT_DOCTORS,
      priceList: data.priceList || [],
      cpapProducts: data.cpapProducts || [],
    };
    setAppts(norm.appts); setHospitals(norm.hospitals); setTechs(norm.techs); setAssign(norm.assignments);
    setCheckins(norm.checkins); setDayBlocks(norm.dayBlocks); setCompanyHolidays(norm.companyHolidays);
    setTechRates(norm.techRates); setSalesList(norm.salesList); setDoctors(norm.doctors); setPriceList(norm.priceList); setCpapProducts(norm.cpapProducts);
    saveToLocal(norm);
    setCloudEmpty(false);
  };

  // ── Cloud: ล็อกอิน / โหลดข้อมูล / ออกจากระบบ / อัปเดตอัตโนมัติ ──
  const applyLoaded = (role, d) => {
    const st = d.settings || {};
    setAppts(d.appts);
    if(d.hospitals.length) setHospitals(d.hospitals); else if(role!=="admin") setHospitals([]);
    setTechs(st.techs || INIT_TECHS); setAssign(st.assignments || {}); setCheckins(st.checkins || {});
    setDayBlocks(st.dayBlocks || {}); setCompanyHolidays(st.companyHolidays || []); setTechRates(st.techRates || {});
    setSalesList(st.salesList || INIT_SALES); setDoctors(st.doctors || INIT_DOCTORS); setPriceList(st.priceList || []); setCpapProducts(st.cpapProducts || []);
  };
  const cloudLogin = async (u, pin) => {
    try {
      const prof = await sbLogin(sbEmail(u), pin);
      if(prof.role!==u.role || (u.role==="hospital" && prof.hosp_id!==u.hospId)) { sbLogout(); return "บัญชีไม่ตรงกับที่เลือก"; }
      const d = await sbLoadAll(prof.role);
      applyLoaded(prof.role, d);
      setCloudEmpty(prof.role==="admin" && d.hospitals.length===0);
      setSyncState({ status:"saved", err:"" }); setLastSaved(new Date().toISOString());
      return null;
    } catch(e) {
      sbLogout();
      return e.status===400 ? "PIN ไม่ถูกต้อง กรุณาลองใหม่" : `เชื่อมต่อระบบไม่ได้ (${e.message})`;
    }
  };
  const doLogout = () => {
    sbLogout(); setUser(null);
    setAppts([]); setCheckins({}); setAssign({}); setDayBlocks({}); setHospitals(INIT_HOSPITALS.map(h=>({pin:"",...h})));
  };
  // รายชื่อ รพ. สำหรับหน้า Login (ก่อนเข้าระบบ)
  useEffect(()=>{
    sbRaw("/rest/v1/rpc/login_directory", { method:"POST", body:{}, token:SB_KEY }).then(rows=>{
      if(!rows?.length) return;
      const order = INIT_HOSPITALS.map(h=>h.id);
      const list = rows.map(r=>({ id:r.id, name:r.name, short:r.short, city:r.city, cpapOnly:r.cpap_only, cap:0, psgPrice:0, pin:"" }))
        .sort((x,y)=>{ const a=order.indexOf(x.id), b=order.indexOf(y.id); return (a<0?99:a)-(b<0?99:b); });
      setHospitals(prev => userRef.current ? prev : list);
    }).catch(()=>{});
  }, []);
  // ดึงการเปลี่ยนแปลงจากเครื่องอื่นทุก 15 วินาที
  useEffect(()=>{
    if(!user) return;
    let stop = false;
    const tick = async () => {
      if(stop || document.hidden || _sb.pending>0 || !_sb.session) return;
      try {
        const d = await sbPoll(user.role);
        if(stop || _sb.pending>0) return;
        if(d.appts) setAppts(prev => {
          const rm = new Set(d.appts.remove||[]); const m = new Map(prev.filter(a=>!rm.has(a.id)).map(a=>[a.id,a]));
          d.appts.upsert.forEach(a=>m.set(a.id,a)); return [...m.values()];
        });
        const S = d.settings||{};
        if(S.techs) setTechs(S.techs); if(S.assignments) setAssign(S.assignments); if(S.checkins) setCheckins(S.checkins);
        if(S.dayBlocks) setDayBlocks(S.dayBlocks); if(S.companyHolidays) setCompanyHolidays(S.companyHolidays);
        if(S.techRates) setTechRates(S.techRates); if(S.salesList) setSalesList(S.salesList); if(S.doctors) setDoctors(S.doctors); if(S.priceList) setPriceList(S.priceList); if(S.cpapProducts) setCpapProducts(S.cpapProducts);
      } catch(e) { /* รอบหน้าลองใหม่ */ }
    };
    const id = setInterval(tick, 15000);
    return ()=>{ stop = true; clearInterval(id); };
  }, [user]);

  const isAdmin   = user?.role==="admin";
  const isTech    = user?.role==="tech";
  const isSales   = user?.role==="sales";
  const isHospital= user?.role==="hospital";
  // ตรวจว่า รพ. นี้เป็น CPAP-only หรือไม่
  const myHosp    = isHospital ? hospitals.find(h=>h.id===user.hospId) : null;
  const isCpapOnly= myHosp?.cpapOnly===true;

  const tabs = [
    // Paste — Sleep Test รพ. เท่านั้น (ไม่ใช่ CPAP-only)
    ...(isAdmin ? [{ id:"dashboard", label:"Dashboard", icon:"ti-dashboard" }] : []),

    // รายเดือน — Sleep Test รพ. เท่านั้น
    ...((isAdmin || isTech || (isHospital && !isCpapOnly)) ? [{ id:"summary", label:"รายเดือน", icon:"ti-layout-list" }] : []),
    // ค้นหา — ทุก role
    { id:"search",    label:"ค้นหา",           icon:"ti-search"            },
    // เงื่อนไข CPAP — ทุก role เห็น
    { id:"cpapinfo",  label:"เงื่อนไข CPAP",   icon:"ti-file-certificate"  },
    ...(isAdmin||isSales||isTech ? [{ id:"cpapspec", label:"CPAP Specification", icon:"ti-lungs" }] : []),
    // CPAP Sales — Admin, Sales, CPAP-only รพ.
    ...(isSales||isAdmin||(isHospital&&isCpapOnly) ? [{ id:"cpapsales", label:(isHospital&&isCpapOnly)?"ติดตามการทดลอง CPAP และ request การทดลอง CPAP":"CPAP Sales", icon:"ti-device-heart-monitor"}] : []),
    // รายงาน — ไม่ใช่ CPAP-only รพ. (CPAP-only ไม่มี PSG report)
    ...(!isCpapOnly ? [{ id:"report", label:"รายงาน", icon:"ti-chart-bar" }] : []),
    // Sale Report — Admin เท่านั้น
    ...(isAdmin ? [{ id:"sales",   label:"Sale Report 3N",  icon:"ti-shopping-cart"     }] : []),
    ...(isAdmin||isTech ? [{ id:"schedule", label:"ตารางเวร",   icon:"ti-calendar-stats" }] : []),
    ...(isAdmin||isTech ? [{ id:"techcal",  label:"ปฏิทิน Tech",icon:"ti-calendar-month"  }] : []),
    ...(isAdmin ? [
      { id:"hospitals", label:"โรงพยาบาล",    icon:"ti-building-hospital" },
      { id:"techs",     label:"Sleep Tech",    icon:"ti-stethoscope"       },
      { id:"doctors",   label:"จัดการข้อมูลแพทย์", icon:"ti-user-heart"     },
      { id:"prices",    label:"ฐานข้อมูลราคา", icon:"ti-receipt-2"          },
      { id:"staffpins",  label:"ตั้งค่า PIN",    icon:"ti-lock-cog"          },
    ] : []),
  ];

  const tabLabel = t => lang==="en" ? ((t.id==="cpapsales"&&isHospital&&isCpapOnly)?"CPAP Trial Tracking & Requests":(EN_TAB[t.id]||t.label)) : t.label;
  if(!user) return <LoginScreen hospitals={hospitals} cloudLogin={cloudLogin} onLogin={u=>{ setUser(u); const h=hospitals.find(x=>x.id===u.hospId); setTab(u.role==="admin"?"dashboard":u.role==="tech"?"schedule":u.role==="sales"?"cpapsales":(h?.cpapOnly?"cpapsales":"summary")); }} />;

  const totalVisible = appts.filter(a=>(user.role==="hospital" ? a.hospId===user.hospId : true) && a.status!=="cancelled").length;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
  const todayAppts = appts.filter(a=>a.date===todayStr && (user.role==="hospital"?a.hospId===user.hospId:true) && a.status!=="cancelled").length;

  return (
    <div style={{ display:"flex", height:"100vh", fontFamily:FONT, background:T.bg }}>

      {/* ── Sidebar ── */}
      <div style={{ width:244, background:"linear-gradient(180deg,#9a5cc0 0%,#7c4a9e 45%,#5b2a86 100%)", display:"flex", flexDirection:"column", flexShrink:0, boxShadow:"4px 0 32px rgba(42,15,92,.28)", borderRadius:"0 44px 0 0", margin:"0", overflow:"hidden" }}>

        {/* Logo */}
        <div style={{ padding:"18px 20px 14px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            {/* Logo slot — swap the SVG below with <img src="..."/> when ready */}
            <div style={{ width:44, height:44, borderRadius:12, overflow:"hidden", flexShrink:0, border:"1.5px solid rgba(255,255,255,.15)", position:"relative" }}>
              <svg width="44" height="44" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                <rect width="200" height="200" fill="rgba(255,255,255,0.10)"/>
                <text x="12" y="128" fontFamily="Arial Black,sans-serif" fontWeight="900" fontSize="100" fill="white">3N</text>
                <path d="M118 148 L131 110 L143 130 L155 96 L170 148" stroke="#fbbf24" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
              </svg>

            </div>
            <div>
              <div style={{ fontSize:16, fontWeight:800, color:"white", letterSpacing:"-0.02em" }}>
                {isHospital
                  ? (hospitals.find(h=>h.id===user.hospId)?.name || "3N Sleep Care")
                  : "3N Sleep Care"}
              </div>
              <div style={{ fontSize:12, color:"rgba(255,255,255,.4)", marginTop:2 }}>
                {isHospital ? "ระบบการนัดหมายตรวจการนอนหลับ" : "Sleep Healthcare & Respiratory Care"}
              </div>
            </div>
          </div>
        </div>

        {/* Stats cards */}
        <div style={{ padding:"0 14px 16px", display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
          <div style={{ padding:"12px 13px", background:"rgba(255,255,255,.08)", borderRadius:12, border:"0.5px solid rgba(255,255,255,.1)" }}>
            <div style={{ fontSize:11, color:"rgba(255,255,255,.45)", fontWeight:600, textTransform:"uppercase", letterSpacing:".06em" }}>{lang==="en"?"Total":"ทั้งหมด"}</div>
            <div style={{ fontSize:26, fontWeight:800, color:"white", lineHeight:1.1, marginTop:4 }}>{totalVisible}</div>
            <div style={{ fontSize:12, color:"rgba(255,255,255,.4)" }}>{lang==="en"?"appointments":"นัดหมาย"}</div>
          </div>
          <div style={{ padding:"12px 13px", background:"rgba(251,191,36,.15)", borderRadius:12, border:"0.5px solid rgba(251,191,36,.25)" }}>
            <div style={{ fontSize:11, color:"#fbbf24", fontWeight:600, textTransform:"uppercase", letterSpacing:".06em" }}>{lang==="en"?"Today":"วันนี้"}</div>
            <div style={{ fontSize:26, fontWeight:800, color:"#fbbf24", lineHeight:1.1, marginTop:4 }}>{todayAppts}</div>
            <div style={{ fontSize:12, color:"rgba(251,191,36,.7)" }}>{lang==="en"?"cases":"ราย"}</div>
          </div>
        </div>

        {/* Nav */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"0 20px 8px" }}>
          <span style={{ fontSize:12, color:"rgba(255,255,255,.6)", fontWeight:700, textTransform:"uppercase", letterSpacing:".08em" }}>{lang==="en"?"Menu":"เมนู"}</span>
          <div style={{ display:"flex", background:"rgba(255,255,255,.18)", borderRadius:999, padding:2 }}>
            {[["th","TH"],["en","EN"]].map(([k,l])=>(
              <button key={k} onClick={()=>changeLang(k)} style={{ border:"none", cursor:"pointer", padding:"3px 11px", borderRadius:999, fontSize:12, fontWeight:700, fontFamily:FONT, background:lang===k?"#fff":"transparent", color:lang===k?"#5b2a86":"#fff" }}>{l}</button>
            ))}
          </div>
        </div>
        <nav style={{ padding:"0 10px", flex:1, minHeight:0, overflowY:"auto" }}>
          {tabs.map(t=>{ const on=tab===t.id; return (
            <div key={t.id} onClick={()=>setTab(t.id)} style={{ display:"flex", alignItems:"center", gap:11, padding:"12px 14px", borderRadius:12, fontSize:15, color: on?"#5b2a86":"#ffffff", background: on?"#ffffff":"transparent", boxShadow: on?"0 6px 16px -6px rgba(20,5,60,.5)":"none", cursor:"pointer", marginBottom:3, fontWeight:700, transition:"all .15s", letterSpacing:"0.01em" }}>
              <div style={{ width:34, height:34, borderRadius:9, background:"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all .15s" }}>
                <i className={`ti ${t.icon}`} style={{ fontSize:18 }}></i>
              </div>
              {tabLabel(t)}
            </div>
          );})}
        </nav>

        {/* Auto-save indicator */}
        {(lastSaved || syncState.status!=="idle") && (
          <div style={{ padding:"0 14px 6px", display:"flex", alignItems:"center", gap:6 }}>
            <i className={`ti ${syncState.status==="error"?"ti-cloud-off":"ti-cloud-check"}`} style={{ fontSize:14, color:syncState.status==="error"?"#fecaca":"rgba(255,255,255,.55)" }}></i>
            <span style={{ fontSize:12, color:syncState.status==="error"?"#fecaca":"rgba(255,255,255,.6)" }}>
              {syncState.status==="saving" ? "กำลังบันทึก…" : syncState.status==="error" ? `บันทึกไม่สำเร็จ: ${syncState.err}` : `บันทึกบน Cloud แล้ว ${new Date(lastSaved).toLocaleTimeString("th-TH",{hour:"2-digit",minute:"2-digit"})}`}
            </span>
          </div>
        )}

        {/* User card */}
        <div style={{ padding:"6px 14px 18px" }}>
          <div style={{ padding:"14px 15px", background:"rgba(255,255,255,.07)", borderRadius:14, border:"0.5px solid rgba(255,255,255,.1)" }}>
            <div style={{ display:"flex", alignItems:"center", gap:11, marginBottom:12 }}>
              <div style={{ width:38, height:38, borderRadius:"50%", background:"rgba(255,255,255,.15)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <i className="ti ti-user" style={{ fontSize:17, color:"rgba(255,255,255,.8)" }}></i>
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight:700, color:"white", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{user.name}</div>
                <div style={{ fontSize:13, color:"rgba(255,255,255,.4)", marginTop:1 }}>{user.role==="admin"?"Admin 3N":user.role==="tech"?"Sleep Technician":user.role==="sales"?"3N Sales":"โรงพยาบาล"}</div>
              </div>
            </div>
            <button onClick={doLogout} style={{ width:"100%", padding:"8px", fontSize:14, borderRadius:9, border:"0.5px solid rgba(255,255,255,.15)", background:"transparent", color:"rgba(255,255,255,.5)", cursor:"pointer", fontFamily:FONT, fontWeight:500, display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
              <i className="ti ti-logout" style={{ fontSize:15 }}></i> {lang==="en"?"Log out":"ออกจากระบบ"}
            </button>
          </div>
          <div style={{ textAlign:"center", marginTop:12, fontSize:12, color:"rgba(255,255,255,.2)" }}>www.3nthailand.com</div>
        </div>
      </div>

      {/* ── Main ── */}
      <div style={{ flex:1, overflow:"hidden", display:"flex", flexDirection:"column" }}>
        {/* Top bar */}
        <div style={{ padding:"16px 28px", background:"rgba(255,255,255,.88)", backdropFilter:"saturate(1.4) blur(12px)", borderBottom:`1px solid ${T.line}`, boxShadow:"0 1px 0 rgba(255,255,255,.8), 0 8px 24px -16px rgba(15,23,42,.18)", display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
          <div>
            <div style={{ fontSize:21, fontWeight:700, color:T.navy, letterSpacing:"-0.015em" }}>
              {lang==="en"?((tab==="cpapsales"&&isCpapOnly)?"CPAP Trial Tracking & Requests":EN_TITLE[tab]):tab==="dashboard"?"Dashboard — ภาพรวม 3N Sleep Care":tab==="summary"?"ตารางนัดหมายรายเดือน":tab==="search"?"ค้นหาผู้ป่วย":tab==="cpapinfo"?"เงื่อนไขการเบิกจ่าย CPAP — ประกันสังคม":tab==="cpapsales"?(isCpapOnly?"ติดตามการทดลอง CPAP และ request การทดลอง CPAP":"CPAP Sales — รายชื่อผู้ป่วย"):tab==="report"?"รายงานสรุป":tab==="sales"?"Sale Report 3N":tab==="schedule"?"ตารางเวร Sleep Tech":tab==="techcal"?"ปฏิทิน Sleep Technician":tab==="doctors"?"จัดการข้อมูลแพทย์ — ประวัติและค่าอ่านผล":tab==="cpapspec"?"CPAP Specification — สเปกเครื่องและใบอนุญาต":tab==="prices"?"ฐานข้อมูลราคา — ราคาที่เสนอและช่วงเวลามีผล":tab==="hospitals"?"จัดการโรงพยาบาล":tab==="staffpins"?"ตั้งค่า PIN เจ้าหน้าที่":"จัดการ Sleep Technician"}
            </div>
            <div style={{ fontSize:14, color:T.muted, marginTop:2 }}>
              {user.role==="admin"?"3N Admin — เข้าถึงทุก รพ.":user.role==="tech"?"Sleep Tech — ดูตารางและยืนยันเวร":`${hospitals.find(h=>h.id===user.hospId)?.name||""}`}
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            {isAdmin && (
              <DataManager doctors={doctors} priceList={priceList} cpapProducts={cpapProducts} 
                appts={appts} hospitals={hospitals} techs={techs}
                assignments={assignments} checkins={checkins} dayBlocks={dayBlocks}
                techRates={techRates} salesList={salesList} companyHolidays={companyHolidays}
                onImport={handleImport}
              />
            )}
            <IllustrationCalendar />
          </div>
        </div>
        <div style={{ flex:1, display:"flex", flexDirection:"column", minHeight:0, overflow:"hidden" }}>
          {cloudEmpty && user.role==="admin" && (
            <div style={{ margin:"14px 20px 0", padding:"14px 16px", borderRadius:14, background:"#fff7ed", border:"1.5px solid #fdba74", display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
              <i className="ti ti-cloud-upload" style={{ fontSize:26, color:"#ea580c" }}></i>
              <div style={{ flex:1, minWidth:240 }}>
                <div style={{ fontSize:15, fontWeight:800, color:"#9a3412" }}>ฐานข้อมูลกลาง (Cloud) ยังว่างอยู่</div>
                <div style={{ fontSize:13, color:"#9a3412" }}>เริ่มต้นใหม่จะสร้างรายชื่อ รพ. และค่าเริ่มต้น โดยไม่มีนัดหมายเดิม · ข้อมูลเก่าในเบราว์เซอร์และไฟล์ Backup ยังอยู่ ไม่ถูกลบ</div>
              </div>
              <button onClick={()=>handleImport({})} style={{ ...modalPrimaryBtn, flex:"none", padding:"10px 18px" }}>
                เริ่มต้นใหม่ (ไม่นำเข้าข้อมูลเดิม)
              </button>
              {localData?.appts?.length>0 && (
                <button onClick={()=>handleImport(localData)} style={{ ...modalGhostBtn, flex:"none", padding:"10px 14px", color:"#6d28d9", borderColor:"#ddd6fe" }}>
                  นำเข้าข้อมูลเดิม {localData.appts.length} นัด
                </button>
              )}
              
            </div>
          )}
          {tab==="dashboard"  && <AdminDashboard    user={user} appointments={appts} hospitals={hospitals} techs={techs} assignments={assignments} techRates={techRates} onNavigate={setTab} />}
          {tab==="summary"   && <MonthlySummary    user={user} appointments={appts} setAppointments={setApptsSave} hospitals={hospitals} techs={techs} assignments={assignments} setAssignments={setAssignSave} checkins={checkins} setCheckins={setCheckinSave} dayBlocks={dayBlocks} setDayBlocks={setBlocksSave} companyHolidays={companyHolidays} setCompanyHolidays={setCompanyHolidays} salesList={salesList} />}
          {tab==="search"    && <SearchView        user={user} appointments={appts} hospitals={hospitals} />}
          {tab==="cpapinfo"  && <CpapInfoPage />}
          {tab==="cpapsales" && <SalesPatientView  user={user} appointments={appts} hospitals={hospitals} setAppointments={setApptsSave} salesList={salesList} isCpapOnlyHosp={isCpapOnly} />}
          {tab==="report"    && <ReportView        user={user} appointments={appts} hospitals={hospitals} techs={techs} assignments={assignments} techRates={techRates} />}
          {tab==="sales"     && <SalesView         user={user} appointments={appts} hospitals={hospitals} salesList={salesList} setAppointments={setApptsSave} />}
          {tab==="schedule"  && <TechScheduleView  user={user} techs={techs} appointments={appts} hospitals={hospitals} assignments={assignments} checkins={checkins} setCheckins={setCheckinSave} />}
          {tab==="techcal"   && <TechCalendarView  user={user} techs={techs} appointments={appts} hospitals={hospitals} assignments={assignments} />}
          {tab==="hospitals" && <ManageHospitals   hospitals={hospitals} setHospitals={setHospsSave} />}
          {tab==="cpapspec"  && <CpapSpecs products={cpapProducts} setProducts={setProductsSave} canEdit={isAdmin} />}
          {tab==="prices"    && <ManagePrices prices={priceList} setPrices={setPricesSave} hospitals={hospitals} />}
          {tab==="doctors"   && <ManageDoctors doctors={doctors} setDoctors={setDoctorsSave} appts={appts} />}
          {tab==="techs"     && <ManageTechs       techs={techs} setTechs={setTechsSave} techRates={techRates} setTechRates={setRatesSave} salesList={salesList} setSalesList={setSalesSave} />}
          {tab==="staffpins" && <StaffPinSettings staffPins={staffPins} setStaffPins={(p)=>{ setStaffPins(p); saveToLocal({staffPins:p}); }} />}
        </div>
      </div>
    </div>
  );
}

