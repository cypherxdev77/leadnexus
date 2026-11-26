import { useState, useEffect } from "react";

// ── Corner HUD ornament ──────────────────────────────────────────────────────
const CornerHUD = ({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) => {
  const isLeft = pos === "tl" || pos === "bl";
  const isTop  = pos === "tl" || pos === "tr";
  return (
    <div style={{
      position: "fixed",
      top: isTop ? 32 : "auto", bottom: !isTop ? 32 : "auto",
      left: isLeft ? 32 : "auto", right: !isLeft ? 32 : "auto",
      display: "flex", alignItems: "center", gap: 8,
      flexDirection: isLeft ? "row" : "row-reverse", opacity: 0.7,
    }}>
      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#4FC3F7", boxShadow: "0 0 6px #4FC3F7" }} />
      <div style={{
        background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)",
        borderRadius: 4, padding: "6px 10px",
        display: "grid", gridTemplateColumns: "repeat(6, 4px)", gap: 2,
      }}>
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} style={{ width: 4, height: 4, borderRadius: 1, background: i % 3 === 0 ? "rgba(79,195,247,.6)" : "rgba(255,255,255,.15)" }} />
        ))}
      </div>
    </div>
  );
};

// ── Circuit lines ────────────────────────────────────────────────────────────
const CircuitLines = () => (
  <svg style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", opacity: 0.18 }}
    viewBox="0 0 1024 640" preserveAspectRatio="xMidYMid slice">
    <line x1="0"   y1="56"  x2="350" y2="56"  stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="674" y1="56"  x2="1024" y2="56" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="0"   y1="584" x2="350" y2="584" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="674" y1="584" x2="1024" y2="584" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="350" y1="56"  x2="350" y2="200" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="674" y1="56"  x2="674" y2="200" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="350" y1="584" x2="350" y2="440" stroke="#4FC3F7" strokeWidth=".6"/>
    <line x1="674" y1="584" x2="674" y2="440" stroke="#4FC3F7" strokeWidth=".6"/>
    {([[0,56],[1024,56],[0,584],[1024,584]] as [number,number][]).map(([x,y],i) => (
      <rect key={i} x={x-3} y={y-3} width={6} height={6} fill="#4FC3F7" opacity=".6" rx="1"/>
    ))}
  </svg>
);

// ── Animated logo ring ───────────────────────────────────────────────────────
const LogoRing = () => {
  const [angle, setAngle] = useState(0);
  useEffect(() => {
    let raf: number;
    const tick = () => { setAngle(a => (a + 0.8) % 360); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div style={{ position: "relative", width: 56, height: 56, margin: "0 auto 16px" }}>
      <svg viewBox="0 0 64 64" style={{ position: "absolute", inset: 0, transform: `rotate(${angle}deg)` }}>
        <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(79,195,247,.25)" strokeWidth="1.5"/>
        <circle cx="32" cy="4" r="3" fill="#4FC3F7"/>
        <circle cx="32" cy="60" r="1.5" fill="#4FC3F7" opacity=".4"/>
      </svg>
      <div style={{
        position: "absolute", inset: 9, borderRadius: "50%",
        background: "linear-gradient(135deg,#1a1f2e,#0d1117)",
        border: "1.5px solid rgba(79,195,247,.4)",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 0 20px rgba(79,195,247,.3), inset 0 0 10px rgba(0,0,0,.5)",
      }}>
        <svg viewBox="0 0 28 28" width="20" height="20">
          <path d="M10 4 C6 8 6 20 10 24" stroke="#4FC3F7" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
          <path d="M18 4 C22 8 22 20 18 24" stroke="url(#lg2)" strokeWidth="2.2" fill="none" strokeLinecap="round"/>
          <defs>
            <linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4FC3F7"/><stop offset="100%" stopColor="#1565C0"/>
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
};

// ── Dot row ──────────────────────────────────────────────────────────────────
const DotRow = ({ count = 6 }: { count?: number }) => (
  <div style={{ display: "flex", gap: 4 }}>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} style={{ width: 3, height: 3, borderRadius: "50%", background: i === 0 ? "#4FC3F7" : "rgba(255,255,255,.2)" }} />
    ))}
  </div>
);

// ── Field ────────────────────────────────────────────────────────────────────
type IconType = "email" | "lock" | "user";

const ICONS: Record<IconType, JSX.Element> = {
  email: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>,
  lock:  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  user:  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
};

interface FieldProps { type: string; placeholder: string; value: string; onChange: (v: string) => void; icon: IconType; }

const Field = ({ type, placeholder, value, onChange, icon }: FieldProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ position: "relative", borderBottom: `1px solid ${focused ? "rgba(79,195,247,.6)" : "rgba(255,255,255,.12)"}`, paddingBottom: 2, transition: "border-color .2s" }}>
      <div style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", color: focused ? "#4FC3F7" : "rgba(255,255,255,.35)", transition: "color .2s", display: "flex" }}>
        {ICONS[icon]}
      </div>
      <input
        type={type} placeholder={placeholder} value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{
          width: "100%", background: "transparent", border: "none", outline: "none",
          padding: "9px 8px 7px 26px", color: "rgba(255,255,255,.9)",
          fontSize: 13.5, fontFamily: "'DM Sans',sans-serif", letterSpacing: ".01em", boxSizing: "border-box",
        }}
      />
      {focused && <div style={{ position: "absolute", bottom: -1, left: 0, right: 0, height: 1, background: "linear-gradient(90deg,transparent,#4FC3F7,transparent)", animation: "glow-slide 1.2s ease-in-out infinite" }} />}
    </div>
  );
};

// ── Submit button ────────────────────────────────────────────────────────────
interface BtnProps { label: string; loadingLabel: string; loading: boolean; onClick: () => void; }
const SubmitBtn = ({ label, loadingLabel, loading, onClick }: BtnProps) => (
  <button onClick={onClick} disabled={loading} style={{
    width: "100%", height: 44,
    background: loading ? "linear-gradient(135deg,#1a5276,#1565C0)" : "linear-gradient(135deg,#1976D2,#1565C0)",
    border: "none", borderRadius: 8, color: "#fff",
    fontSize: 14.5, fontWeight: 600, fontFamily: "'DM Sans',sans-serif",
    letterSpacing: ".06em", cursor: loading ? "not-allowed" : "pointer",
    transition: "opacity .2s",
    animation: !loading ? "btn-pulse 2.4s ease-in-out infinite" : "none",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
  }}
    onMouseEnter={e => !loading && ((e.currentTarget as HTMLElement).style.opacity = ".88")}
    onMouseLeave={e => !loading && ((e.currentTarget as HTMLElement).style.opacity = "1")}
  >
    {loading ? (
      <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" style={{ animation: "spin-slow .8s linear infinite" }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>{loadingLabel}</>
    ) : label}
  </button>
);

// ── Password strength ─────────────────────────────────────────────────────────
const StrengthBar = ({ pw }: { pw: string }) => {
  if (!pw) return null;
  const score = pw.length < 6 ? 1 : pw.length < 10 && !/[^a-zA-Z0-9]/.test(pw) ? 2 : pw.length >= 10 && /[^a-zA-Z0-9]/.test(pw) && /[0-9]/.test(pw) ? 4 : 3;
  const colors = ["", "#ef5350", "#FFA726", "#66BB6A", "#4FC3F7"];
  const labels = ["", "Faible", "Moyen", "Fort", "Excellent"];
  return (
    <div style={{ marginTop: 5 }}>
      <div style={{ display: "flex", gap: 3, marginBottom: 3 }}>
        {[1,2,3,4].map(i => <div key={i} style={{ flex: 1, height: 2, borderRadius: 2, background: i <= score ? colors[score] : "rgba(255,255,255,.1)", transition: "background .3s" }}/>)}
      </div>
      <span style={{ fontSize: 10.5, color: colors[score], fontFamily: "'DM Sans',sans-serif" }}>{labels[score]}</span>
    </div>
  );
};

// ── Main ─────────────────────────────────────────────────────────────────────
export default function AuthPage() {
  const [tab, setTab]             = useState<"login" | "register">("login");
  const [slideState, setSlideState] = useState<"idle" | "out" | "in">("idle");
  const [pendingTab, setPendingTab] = useState<"login" | "register">("login");

  const [lEmail, setLEmail]   = useState("");
  const [lPass, setLPass]     = useState("");
  const [lLoading, setLLoading] = useState(false);

  const [rName, setRName]     = useState("");
  const [rEmail, setREmail]   = useState("");
  const [rPass, setRPass]     = useState("");
  const [rPass2, setRPass2]   = useState("");
  const [rAgree, setRAgree]   = useState(false);
  const [rLoading, setRLoading] = useState(false);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setTimeout(() => setMounted(true), 80); }, []);

  const switchTab = (next: "login" | "register") => {
    if (next === tab || slideState !== "idle") return;
    setPendingTab(next);
    setSlideState("out");
    setTimeout(() => {
      setTab(next);
      setSlideState("in");
      setTimeout(() => setSlideState("idle"), 240);
    }, 200);
  };

  const toRight = pendingTab === "register";

  const formAnim = slideState === "out"
    ? (toRight ? "slide-out-left .2s ease forwards" : "slide-out-right .2s ease forwards")
    : slideState === "in"
    ? (toRight ? "slide-in-right .24s ease forwards" : "slide-in-left .24s ease forwards")
    : "none";

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com"/>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Rajdhani:wght@500;600&display=swap" rel="stylesheet"/>
      <style>{`
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        body{background:#0a0e14}
        input::placeholder{color:rgba(255,255,255,.28)}
        @keyframes glow-slide{0%,100%{opacity:0;transform:scaleX(.3)}50%{opacity:1;transform:scaleX(1)}}
        @keyframes card-in{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes spin-slow{to{transform:rotate(360deg)}}
        @keyframes btn-pulse{0%,100%{box-shadow:0 0 0 0 rgba(25,118,210,.5)}50%{box-shadow:0 0 0 8px rgba(25,118,210,0)}}
        @keyframes slide-out-left{from{opacity:1;transform:translateX(0)}to{opacity:0;transform:translateX(-30px)}}
        @keyframes slide-out-right{from{opacity:1;transform:translateX(0)}to{opacity:0;transform:translateX(30px)}}
        @keyframes slide-in-right{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:translateX(0)}}
        @keyframes slide-in-left{from{opacity:0;transform:translateX(-30px)}to{opacity:1;transform:translateX(0)}}
      `}</style>

      {/* bg */}
      <div style={{ position:"fixed",inset:0,background:"radial-gradient(ellipse 80% 60% at 50% 40%,#0d1d2e,#070b10)",overflow:"hidden" }}>
        <div style={{ position:"absolute",inset:0,backgroundImage:"url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.04'/%3E%3C/svg%3E\")",opacity:0.4 }}/>
      </div>
      <CircuitLines/>
      <CornerHUD pos="tl"/><CornerHUD pos="tr"/><CornerHUD pos="bl"/><CornerHUD pos="br"/>

      {/* center */}
      <div style={{ position:"fixed",inset:0,display:"flex",alignItems:"center",justifyContent:"center" }}>
        <div style={{
          width:"100%", maxWidth: tab === "register" ? 330 : 312,
          background:"rgba(13,19,28,.84)", backdropFilter:"blur(24px)",
          border:"1px solid rgba(79,195,247,.13)", borderRadius:16,
          padding:"26px 24px 24px",
          boxShadow:"0 24px 64px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.04) inset",
          animation: mounted ? "card-in .5s cubic-bezier(.22,1,.36,1) both" : "none",
          transition:"max-width .3s ease",
        }}>

          {/* dots */}
          <div style={{ display:"flex",justifyContent:"space-between",marginBottom:14 }}>
            <DotRow/><DotRow/>
          </div>

          {/* logo */}
          <LogoRing/>

          {/* tab switcher */}
          <div style={{ display:"flex",background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.08)",borderRadius:8,padding:3,marginBottom:20,position:"relative" }}>
            <div style={{
              position:"absolute",top:3,bottom:3,
              left: tab==="login" ? 3 : "calc(50% + 1.5px)",
              width:"calc(50% - 4.5px)",
              background:"linear-gradient(135deg,#1a2a3a,#162032)",
              border:"1px solid rgba(79,195,247,.2)",borderRadius:6,
              transition:"left .25s cubic-bezier(.22,1,.36,1)",
              boxShadow:"0 2px 8px rgba(0,0,0,.4)",
            }}/>
            {(["login","register"] as const).map(t => (
              <button key={t} onClick={() => switchTab(t)} style={{
                flex:1,padding:"7px 0",background:"transparent",border:"none",borderRadius:6,cursor:"pointer",
                position:"relative",zIndex:1,
                color: tab===t ? "#e8edf5" : "rgba(255,255,255,.35)",
                fontSize:13,fontWeight: tab===t ? 600 : 400,
                fontFamily:"'DM Sans',sans-serif",letterSpacing:".04em",transition:"color .2s",
              }}>
                {t === "login" ? "Connexion" : "Inscription"}
              </button>
            ))}
          </div>

          {/* form area */}
          <div style={{ overflow:"hidden" }}>
            <div style={{ animation: formAnim }}>

              {/* ── LOGIN ── */}
              {tab === "login" && (
                <>
                  <p style={{ textAlign:"center",fontSize:12,color:"rgba(255,255,255,.32)",fontFamily:"'DM Sans',sans-serif",marginBottom:18 }}>
                    Pas encore de compte ?{" "}
                    <span onClick={() => switchTab("register")} style={{ color:"#4FC3F7",cursor:"pointer",fontWeight:500 }}>S'inscrire</span>
                  </p>
                  <div style={{ display:"flex",flexDirection:"column",gap:17,marginBottom:10 }}>
                    <Field type="email" placeholder="Adresse email" icon="email" value={lEmail} onChange={setLEmail}/>
                    <Field type="password" placeholder="Mot de passe" icon="lock" value={lPass} onChange={setLPass}/>
                  </div>
                  <div style={{ textAlign:"right",marginBottom:18 }}>
                    <a href="#" style={{ fontSize:11.5,color:"rgba(79,195,247,.65)",fontFamily:"'DM Sans',sans-serif",textDecoration:"none" }}>
                      Mot de passe oublié ?
                    </a>
                  </div>
                  <SubmitBtn label="Se connecter" loadingLabel="Connexion…" loading={lLoading} onClick={() => { setLLoading(true); setTimeout(()=>setLLoading(false),1800); }}/>
                </>
              )}

              {/* ── REGISTER ── */}
              {tab === "register" && (
                <>
                  <p style={{ textAlign:"center",fontSize:12,color:"rgba(255,255,255,.32)",fontFamily:"'DM Sans',sans-serif",marginBottom:18 }}>
                    Déjà un compte ?{" "}
                    <span onClick={() => switchTab("login")} style={{ color:"#4FC3F7",cursor:"pointer",fontWeight:500 }}>Se connecter</span>
                  </p>
                  <div style={{ display:"flex",flexDirection:"column",gap:17,marginBottom:16 }}>
                    <Field type="text" placeholder="Nom complet" icon="user" value={rName} onChange={setRName}/>
                    <Field type="email" placeholder="Adresse email" icon="email" value={rEmail} onChange={setREmail}/>
                    <div>
                      <Field type="password" placeholder="Mot de passe" icon="lock" value={rPass} onChange={setRPass}/>
                      <StrengthBar pw={rPass}/>
                    </div>
                    <Field type="password" placeholder="Confirmer le mot de passe" icon="lock" value={rPass2} onChange={setRPass2}/>
                  </div>
                  {/* CGU */}
                  <label style={{ display:"flex",alignItems:"flex-start",gap:8,marginBottom:18,cursor:"pointer" }}>
                    <input type="checkbox" checked={rAgree} onChange={e=>setRAgree(e.target.checked)} style={{ marginTop:2,accentColor:"#4FC3F7",cursor:"pointer",flexShrink:0 }}/>
                    <span style={{ fontSize:11.5,color:"rgba(255,255,255,.32)",fontFamily:"'DM Sans',sans-serif",lineHeight:1.5 }}>
                      J'accepte les <a href="#" style={{ color:"#4FC3F7",textDecoration:"none" }}>conditions d'utilisation</a> et la <a href="#" style={{ color:"#4FC3F7",textDecoration:"none" }}>politique de confidentialité</a>
                    </span>
                  </label>
                  <SubmitBtn label="Créer un compte" loadingLabel="Création…" loading={rLoading} onClick={() => { setRLoading(true); setTimeout(()=>setRLoading(false),1800); }}/>
                </>
              )}

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
