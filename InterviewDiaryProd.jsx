// ╔══════════════════════════════════════════════════════════════════╗
// ║         INTERVIEW DIARY — PRODUCTION VERSION                    ║
// ║  Firebase Auth (Google) + Firestore + Real-time + Full UI       ║
// ╚══════════════════════════════════════════════════════════════════╝
//
// SETUP INSTRUCTIONS:
// 1. Create a Firebase project at https://console.firebase.google.com
// 2. Enable "Google" as a Sign-in provider (Authentication > Sign-in method)
// 3. Create a Firestore database (Firestore Database > Create database)
// 4. Set Firestore rules to:
//      rules_version = '2';
//      service cloud.firestore.beta1 {
//        match /databases/{database}/documents {
//          match /posts/{postId} {
//            allow read: if true;
//            allow create: if request.auth != null;
//            allow update: if request.auth != null;
//          }
//        }
//      }
// 5. Add your Firebase config below in the FIREBASE_CONFIG object
// 6. In Firebase Console > Authentication > Settings > Authorized domains
//    add your deployment domain (e.g. your-app.vercel.app)
//
// DEPLOY TO VERCEL (free):
// 1. npx create-next-app@latest interview-diary
// 2. Copy this file as pages/index.jsx (or app/page.jsx for App Router)
// 3. npm install firebase
// 4. vercel deploy
// ─────────────────────────────────────────────────────────────────────

import { useState, useEffect, useRef, useCallback } from "react";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 🔥 FIREBASE CONFIG — Replace with your actual Firebase project config
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const FIREBASE_CONFIG = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID",
};
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ── Firebase dynamic loader (works in browser without build step) ──
let firebaseApp, firebaseAuth, firebaseDb;
let fbInitialized = false;

async function initFirebase() {
  if (fbInitialized) return { auth: firebaseAuth, db: firebaseDb };
  try {
    const { initializeApp, getApps } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    const {
      getFirestore, collection, addDoc, getDocs, onSnapshot,
      updateDoc, doc, arrayUnion, arrayRemove, query,
      orderBy, serverTimestamp, limit, startAfter, getDoc
    } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    firebaseApp = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    firebaseAuth = getAuth(firebaseApp);
    firebaseDb   = getFirestore(firebaseApp);
    fbInitialized = true;

    window.__fb = {
      auth: firebaseAuth, db: firebaseDb,
      GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
      collection, addDoc, getDocs, onSnapshot, updateDoc, doc,
      arrayUnion, arrayRemove, query, orderBy, serverTimestamp,
      limit, startAfter, getDoc
    };
    return window.__fb;
  } catch (err) {
    console.error("Firebase init failed:", err);
    return null;
  }
}

// ── Palette & constants ────────────────────────────────────────────
const ACCENT  = "#a855f7";
const ORANGE  = "#f97316";
const PINK    = "#ec4899";
const CYAN    = "#22d3ee";
const SUCCESS = "#22c55e";

const TAG_OPTIONS = [
  "#DB2","#COBOL","#JCL","#CICS","#Mainframe","#VSAM",
  "#MQ","#IMS","#RACF","#REXX","#SQL","#Experience","#Tips","#Question",
];

const AVATAR_COLORS = [ACCENT, ORANGE, PINK, CYAN, "#10b981","#f59e0b","#6366f1"];
function getAvatarColor(uid = "") {
  return AVATAR_COLORS[uid.charCodeAt(0) % AVATAR_COLORS.length];
}
function initials(name = "") {
  return name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase();
}
function timeAgo(ts) {
  if (!ts) return "";
  const ms = ts?.toMillis ? ts.toMillis() : ts;
  const d = Date.now() - ms;
  if (d < 60000)    return "just now";
  if (d < 3600000)  return `${Math.floor(d/60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d/3600000)}h ago`;
  if (d < 604800000) return `${Math.floor(d/86400000)}d ago`;
  return new Date(ms).toLocaleDateString();
}
function extractTags(text) {
  return [...new Set((text.match(/#\w+/g)||[]).map(t=>t.toLowerCase()))];
}

// ── Design tokens ──────────────────────────────────────────────────
const glass = (opacity = 0.08) => ({
  background: `rgba(255,255,255,${opacity})`,
  backdropFilter: "blur(24px)",
  WebkitBackdropFilter: "blur(24px)",
  border: "1px solid rgba(255,255,255,0.13)",
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Sub-components
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function Avatar({ photo, name, uid, size = 40 }) {
  const color = getAvatarColor(uid||name||"");
  if (photo) return (
    <img src={photo} alt={name} style={{
      width:size, height:size, borderRadius:"50%", objectFit:"cover", flexShrink:0,
      boxShadow:`0 0 0 2px ${color}55`
    }} />
  );
  return (
    <div style={{
      width:size, height:size, borderRadius:"50%", flexShrink:0,
      background:`linear-gradient(135deg,${color},${color}99)`,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontWeight:800, color:"#fff", fontSize:size*0.36,
      boxShadow:`0 0 0 2px ${color}44`, letterSpacing:0.5
    }}>{initials(name)}</div>
  );
}

function Chip({ label, active, onClick, small }) {
  return (
    <button onClick={onClick} style={{
      padding: small ? "2px 9px" : "4px 12px",
      borderRadius:20, fontSize: small ? 11 : 12, fontWeight:600,
      border: active ? "none" : "1px solid rgba(255,255,255,0.18)",
      background: active
        ? `linear-gradient(135deg,${ACCENT},${PINK})`
        : "rgba(255,255,255,0.07)",
      color: active ? "#fff" : "rgba(255,255,255,0.7)",
      cursor:"pointer", transition:"all 0.18s", letterSpacing:0.2,
      whiteSpace:"nowrap"
    }}>{label}</button>
  );
}

function Spinner({ size=20, color="#fff" }) {
  return <div style={{
    width:size, height:size, border:`2.5px solid ${color}33`,
    borderTopColor:color, borderRadius:"50%", animation:"spin 0.75s linear infinite", flexShrink:0
  }} />;
}

function Toast({ message, type = "success" }) {
  const bg = type === "error" ? "#ef4444" : type === "info" ? ACCENT : SUCCESS;
  return (
    <div style={{
      position:"fixed", bottom:28, right:28, zIndex:9999,
      background:bg, color:"#fff", borderRadius:14,
      padding:"12px 20px", fontSize:14, fontWeight:600,
      boxShadow:"0 8px 32px rgba(0,0,0,0.3)",
      animation:"slideUp 0.3s ease"
    }}>{message}</div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CommentSection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function CommentSection({ postId, comments = [], currentUser, onAddComment, loading }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    await onAddComment(postId, text.trim());
    setText("");
    setSending(false);
  };

  return (
    <div style={{ marginTop:14, borderTop:"1px solid rgba(255,255,255,0.08)", paddingTop:14 }}>
      {comments.length === 0 && (
        <div style={{ color:"rgba(255,255,255,0.3)", fontSize:13, marginBottom:12, textAlign:"center" }}>
          No comments yet — be the first!
        </div>
      )}
      {comments.map((c, i) => (
        <div key={i} style={{ display:"flex", gap:10, marginBottom:10 }}>
          <Avatar photo={c.userPhoto} name={c.username} uid={c.userId} size={30} />
          <div style={{ ...glass(0.06), borderRadius:12, padding:"8px 12px", flex:1 }}>
            <div style={{ fontSize:12, fontWeight:700, color:getAvatarColor(c.userId), marginBottom:2 }}>{c.username}</div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,0.82)", lineHeight:1.55 }}>{c.text}</div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,0.28)", marginTop:4 }}>{timeAgo(c.createdAt)}</div>
          </div>
        </div>
      ))}
      <div style={{ display:"flex", gap:8, alignItems:"center", marginTop:8 }}>
        <Avatar photo={currentUser.photo} name={currentUser.name} uid={currentUser.uid} size={30} />
        <input
          value={text}
          onChange={e=>setText(e.target.value)}
          onKeyDown={e=>{ if(e.key==="Enter" && !e.shiftKey) { e.preventDefault(); send(); }}}
          placeholder="Add a comment... (Enter to post)"
          style={{
            flex:1, background:"rgba(255,255,255,0.08)", border:"1px solid rgba(255,255,255,0.14)",
            borderRadius:20, padding:"7px 14px", color:"#fff", fontSize:13, outline:"none"
          }}
        />
        <button onClick={send} disabled={!text.trim()||sending} style={{
          background:`linear-gradient(135deg,${ACCENT},${PINK})`,
          border:"none", borderRadius:20, padding:"7px 16px",
          color:"#fff", fontSize:13, fontWeight:700, cursor:"pointer",
          opacity: text.trim() ? 1 : 0.4, transition:"opacity 0.2s",
          display:"flex", alignItems:"center", gap:6
        }}>
          {sending ? <Spinner size={14}/> : "Send"}
        </button>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PostCard
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function PostCard({ post, currentUser, onLike, onAddComment }) {
  const [showComments, setShowComments] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const liked = (post.likes||[]).includes(currentUser.uid);
  const LIMIT = 280;
  const isLong = post.content.length > LIMIT;
  const displayText = isLong && !expanded ? post.content.slice(0,LIMIT)+"…" : post.content;

  return (
    <div style={{
      ...glass(0.07), borderRadius:20, padding:"20px 22px", marginBottom:16,
      boxShadow:"0 8px 40px rgba(0,0,0,0.22)",
      transition:"transform 0.2s, box-shadow 0.2s",
      animation:"fadeUp 0.4s ease"
    }}
      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 20px 56px rgba(0,0,0,0.32)";}}
      onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 8px 40px rgba(0,0,0,0.22)";}}
    >
      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:14 }}>
        <Avatar photo={post.userPhoto} name={post.username} uid={post.userId} size={44} />
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:700, fontSize:15, color:"#fff" }}>{post.username}</div>
          <div style={{ fontSize:12, color:"rgba(255,255,255,0.38)" }}>{timeAgo(post.createdAt)}</div>
        </div>
        {/* Post type badge */}
        {post.tags?.length > 0 && (
          <div style={{
            background:`linear-gradient(135deg,${ACCENT}22,${PINK}22)`,
            border:`1px solid ${ACCENT}44`, borderRadius:10,
            padding:"3px 10px", fontSize:11, color:ACCENT, fontWeight:700
          }}>{post.tags[0]}</div>
        )}
      </div>

      {/* Content */}
      <div style={{
        color:"rgba(255,255,255,0.88)", fontSize:14.5, lineHeight:1.78,
        whiteSpace:"pre-wrap", marginBottom:14
      }}>
        {displayText}
        {isLong && (
          <button onClick={()=>setExpanded(!expanded)} style={{
            background:"none", border:"none", color:ACCENT, cursor:"pointer",
            fontSize:13, fontWeight:600, marginLeft:6
          }}>{expanded ? "Show less" : "Read more"}</button>
        )}
      </div>

      {/* Tags */}
      {post.tags?.length > 0 && (
        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:14 }}>
          {post.tags.map(t=>(
            <span key={t} style={{
              fontSize:12, fontWeight:600, letterSpacing:0.2,
              color:CYAN, background:"rgba(34,211,238,0.12)",
              padding:"3px 10px", borderRadius:20,
              border:"1px solid rgba(34,211,238,0.2)"
            }}>{t}</span>
          ))}
        </div>
      )}

      {/* Action bar */}
      <div style={{ display:"flex", gap:10, alignItems:"center" }}>
        <button onClick={()=>onLike(post.id, liked)} style={{
          background: liked ? "rgba(249,115,22,0.18)" : "rgba(255,255,255,0.06)",
          border: liked ? `1px solid ${ORANGE}55` : "1px solid rgba(255,255,255,0.12)",
          borderRadius:24, padding:"6px 16px", color: liked ? ORANGE : "rgba(255,255,255,0.6)",
          cursor:"pointer", fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6,
          transition:"all 0.18s"
        }}>
          <span style={{ fontSize:15 }}>{liked?"❤️":"🤍"}</span>
          {(post.likes||[]).length}
        </button>

        <button onClick={()=>setShowComments(!showComments)} style={{
          background: showComments ? `rgba(168,85,247,0.18)` : "rgba(255,255,255,0.06)",
          border: showComments ? `1px solid ${ACCENT}55` : "1px solid rgba(255,255,255,0.12)",
          borderRadius:24, padding:"6px 16px", color: showComments ? ACCENT : "rgba(255,255,255,0.6)",
          cursor:"pointer", fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6,
          transition:"all 0.18s"
        }}>
          💬 {(post.comments||[]).length}
        </button>

        <div style={{ flex:1 }} />
        <div style={{ fontSize:11, color:"rgba(255,255,255,0.22)" }}>
          {(post.likes||[]).length === 1 ? "1 like" : `${(post.likes||[]).length} likes`}
        </div>
      </div>

      {showComments && (
        <CommentSection
          postId={post.id}
          comments={post.comments||[]}
          currentUser={currentUser}
          onAddComment={onAddComment}
        />
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SetupBanner — shown when Firebase is not yet configured
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function SetupBanner() {
  const [step, setStep] = useState(0);
  const steps = [
    { icon:"🔥", title:"Create Firebase Project", desc:'Go to console.firebase.google.com → "Add project" → name it.' },
    { icon:"🔐", title:"Enable Google Auth", desc:"Authentication → Sign-in method → Google → Enable → Save." },
    { icon:"🗄️", title:"Create Firestore DB", desc:"Firestore Database → Create database → Start in test mode." },
    { icon:"⚙️", title:"Paste Config", desc:'Project Settings → Your apps → </> → Copy the firebaseConfig object and paste it into FIREBASE_CONFIG at the top of this file.' },
    { icon:"🚀", title:"Deploy to Vercel", desc:"Run: npx create-next-app interview-diary, copy file, npm install firebase, vercel deploy. Done!" },
  ];
  return (
    <div style={{
      ...glass(0.08), borderRadius:24, padding:"32px", maxWidth:600, margin:"40px auto",
      boxShadow:"0 16px 64px rgba(0,0,0,0.3)"
    }}>
      <div style={{ textAlign:"center", marginBottom:28 }}>
        <div style={{ fontSize:36, marginBottom:8 }}>🛠️</div>
        <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22, margin:0, marginBottom:8 }}>
          Connect Your Firebase Project
        </h2>
        <p style={{ color:"rgba(255,255,255,0.5)", fontSize:14, margin:0 }}>
          5 quick steps to go live with real auth + database
        </p>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {steps.map((s,i) => (
          <div key={i} onClick={()=>setStep(i)} style={{
            ...glass(step===i ? 0.13 : 0.05),
            borderRadius:16, padding:"14px 18px", cursor:"pointer",
            border: step===i ? `1px solid ${ACCENT}55` : "1px solid rgba(255,255,255,0.08)",
            transition:"all 0.2s"
          }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{
                width:36, height:36, borderRadius:12, flexShrink:0,
                background: step===i ? `linear-gradient(135deg,${ACCENT},${PINK})` : "rgba(255,255,255,0.08)",
                display:"flex", alignItems:"center", justifyContent:"center", fontSize:18
              }}>{s.icon}</div>
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:"#fff" }}>
                  Step {i+1}: {s.title}
                </div>
                {step===i && (
                  <div style={{ fontSize:13, color:"rgba(255,255,255,0.65)", marginTop:4, lineHeight:1.55 }}>
                    {s.desc}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{
        marginTop:24, background:"rgba(0,0,0,0.3)", borderRadius:14, padding:"14px 18px",
        border:"1px solid rgba(255,255,255,0.08)"
      }}>
        <div style={{ fontSize:12, fontWeight:700, color:ACCENT, marginBottom:8 }}>📋 Firestore Security Rules</div>
        <pre style={{ color:"rgba(255,255,255,0.75)", fontSize:12, margin:0, whiteSpace:"pre-wrap", fontFamily:"monospace", lineHeight:1.7 }}>{`rules_version = '2';
service cloud.firestore.beta1 {
  match /databases/{database}/documents {
    match /posts/{postId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update: if request.auth != null;
    }
  }
}`}</pre>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN APP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function App() {
  const [user,        setUser]        = useState(null);
  const [authReady,   setAuthReady]   = useState(false);
  const [posts,       setPosts]       = useState([]);
  const [postText,    setPostText]    = useState("");
  const [selTags,     setSelTags]     = useState([]);
  const [filterTag,   setFilterTag]   = useState(null);
  const [search,      setSearch]      = useState("");
  const [darkMode,    setDarkMode]    = useState(true);
  const [loginLoading,setLoginLoading]= useState(false);
  const [posting,     setPosting]     = useState(false);
  const [toast,       setToast]       = useState(null);
  const [showMenu,    setShowMenu]    = useState(false);
  const [fbReady,     setFbReady]     = useState(false);
  const [configured,  setConfigured]  = useState(false);
  const unsubRef = useRef(null);

  const showToast = (message, type="success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check if Firebase is configured
  useEffect(() => {
    const isConfigured = FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY";
    setConfigured(isConfigured);
    if (!isConfigured) { setAuthReady(true); return; }

    initFirebase().then(fb => {
      if (!fb) return;
      setFbReady(true);
      fb.onAuthStateChanged(fb.auth, fbUser => {
        if (fbUser) {
          setUser({
            uid:   fbUser.uid,
            name:  fbUser.displayName,
            email: fbUser.email,
            photo: fbUser.photoURL,
          });
          subscribeToFeed(fb);
        } else {
          setUser(null);
          if (unsubRef.current) { unsubRef.current(); unsubRef.current = null; }
          setPosts([]);
        }
        setAuthReady(true);
      });
    });
    return () => { if (unsubRef.current) unsubRef.current(); };
  }, []);

  const subscribeToFeed = useCallback((fb) => {
    if (unsubRef.current) unsubRef.current();
    const q = fb.query(fb.collection(fb.db,"posts"), fb.orderBy("createdAt","desc"), fb.limit(50));
    unsubRef.current = fb.onSnapshot(q, snapshot => {
      setPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, err => {
      console.error(err);
      showToast("Failed to load feed", "error");
    });
  }, []);

  // ── Auth ───────────────────────────────────────────────────────────
  const handleGoogleLogin = async () => {
    setLoginLoading(true);
    try {
      const fb = window.__fb;
      const provider = new fb.GoogleAuthProvider();
      await fb.signInWithPopup(fb.auth, provider);
      showToast("Welcome! You're logged in 🎉");
    } catch (err) {
      console.error(err);
      showToast(err.code === "auth/popup-closed-by-user" ? "Login cancelled" : "Login failed", "error");
    }
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    const fb = window.__fb;
    await fb.signOut(fb.auth);
    setShowMenu(false);
    showToast("Signed out. See you soon!", "info");
  };

  // ── Post ───────────────────────────────────────────────────────────
  const handlePost = async () => {
    if (!postText.trim() || posting) return;
    setPosting(true);
    try {
      const fb = window.__fb;
      const autoTags = extractTags(postText);
      const allTags  = [...new Set([...selTags.map(t=>t.toLowerCase()), ...autoTags])];
      await fb.addDoc(fb.collection(fb.db,"posts"), {
        userId:    user.uid,
        username:  user.name,
        userPhoto: user.photo,
        content:   postText.trim(),
        tags:      allTags,
        likes:     [],
        comments:  [],
        createdAt: fb.serverTimestamp(),
      });
      setPostText(""); setSelTags([]);
      showToast("Posted to the community! ✨");
    } catch (err) {
      console.error(err);
      showToast("Failed to post. Try again.", "error");
    }
    setPosting(false);
  };

  // ── Like ───────────────────────────────────────────────────────────
  const handleLike = async (postId, isLiked) => {
    const fb = window.__fb;
    const ref = fb.doc(fb.db, "posts", postId);
    await fb.updateDoc(ref, {
      likes: isLiked ? fb.arrayRemove(user.uid) : fb.arrayUnion(user.uid)
    });
  };

  // ── Comment ────────────────────────────────────────────────────────
  const handleAddComment = async (postId, text) => {
    const fb = window.__fb;
    const ref = fb.doc(fb.db, "posts", postId);
    await fb.updateDoc(ref, {
      comments: fb.arrayUnion({
        userId:    user.uid,
        username:  user.name,
        userPhoto: user.photo,
        text,
        createdAt: Date.now(),
      })
    });
  };

  const toggleTag = t => setSelTags(p => p.includes(t) ? p.filter(x=>x!==t) : [...p,t]);

  const filteredPosts = posts.filter(p => {
    const matchTag    = !filterTag || (p.tags||[]).includes(filterTag.toLowerCase());
    const matchSearch = !search    || p.content.toLowerCase().includes(search.toLowerCase())
                                   || p.username?.toLowerCase().includes(search.toLowerCase());
    return matchTag && matchSearch;
  });

  // ── Render ─────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight:"100vh", position:"relative", overflow:"hidden",
      fontFamily:"'DM Sans','Segoe UI',sans-serif",
      background: darkMode
        ? "linear-gradient(140deg,#080418 0%,#160830 35%,#1a0a40 65%,#0c1a2e 100%)"
        : "linear-gradient(140deg,#f5f0ff 0%,#fce7f3 50%,#fff7ed 100%)",
      color:"#fff",
      transition:"background 0.5s ease"
    }}>

      {/* ── CSS ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300..800;1,9..40,300..800&family=Syne:wght@700;800;900&display=swap');
        @keyframes spin    { to { transform:rotate(360deg) } }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes orb1    { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(40px,30px) scale(1.08)} }
        @keyframes orb2    { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(-30px,50px) scale(1.05)} }
        @keyframes orb3    { 0%,100%{transform:translate(0,0)} 50%{transform:translate(20px,-40px)} }
        @keyframes pulse   { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes glow    { 0%,100%{box-shadow:0 0 20px ${ACCENT}44} 50%{box-shadow:0 0 48px ${ACCENT}88} }
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:${ACCENT}66;border-radius:10px}
        textarea{resize:none}
        textarea::placeholder,input::placeholder{color:rgba(255,255,255,0.3)}
        .btn-goog:hover{transform:translateY(-3px)!important;box-shadow:0 24px 64px ${ACCENT}55!important}
        .btn-goog:active{transform:translateY(0)!important}
        .nav-btn:hover{background:rgba(255,255,255,0.14)!important}
        .post-btn:hover{transform:translateY(-1px);filter:brightness(1.1)}
      `}</style>

      {/* ── Ambient Orbs ── */}
      <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:0,overflow:"hidden"}}>
        <div style={{position:"absolute",width:700,height:700,borderRadius:"50%",background:`radial-gradient(circle,${ACCENT}22 0%,transparent 65%)`,top:-250,left:-200,animation:"orb1 9s ease-in-out infinite"}}/>
        <div style={{position:"absolute",width:550,height:550,borderRadius:"50%",background:`radial-gradient(circle,${ORANGE}18 0%,transparent 65%)`,top:200,right:-200,animation:"orb2 12s ease-in-out infinite"}}/>
        <div style={{position:"absolute",width:450,height:450,borderRadius:"50%",background:`radial-gradient(circle,${PINK}16 0%,transparent 65%)`,bottom:-150,left:"35%",animation:"orb3 8s ease-in-out infinite"}}/>
        {/* Grid texture */}
        <div style={{position:"absolute",inset:0,backgroundImage:`linear-gradient(rgba(255,255,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.025) 1px,transparent 1px)`,backgroundSize:"48px 48px",maskImage:"radial-gradient(ellipse 80% 80% at 50% 50%,black,transparent)"}}/>
      </div>

      {/* ━━━━ NAVBAR ━━━━ */}
      <nav style={{
        position:"sticky",top:0,zIndex:200,
        background:"rgba(8,4,24,0.75)",backdropFilter:"blur(24px)",WebkitBackdropFilter:"blur(24px)",
        borderBottom:"1px solid rgba(255,255,255,0.07)",
        padding:"0 20px",height:60,
        display:"flex",alignItems:"center",justifyContent:"space-between",gap:12
      }}>
        {/* Logo */}
        <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0}}>
          <div style={{
            width:32,height:32,borderRadius:10,flexShrink:0,
            background:`linear-gradient(135deg,${ACCENT},${PINK},${ORANGE})`,
            display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,
            boxShadow:`0 0 16px ${ACCENT}55`,animation:"glow 3s ease-in-out infinite"
          }}>📖</div>
          <span style={{fontFamily:"'Syne',sans-serif",fontWeight:900,fontSize:16,letterSpacing:-0.5,whiteSpace:"nowrap"}}>
            Interview<span style={{background:`linear-gradient(90deg,${ACCENT},${ORANGE})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>Diary</span>
          </span>
        </div>

        {/* Center search */}
        {user && (
          <div style={{flex:1,maxWidth:340,position:"relative"}}>
            <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",fontSize:14,opacity:0.45}}>🔍</span>
            <input
              value={search} onChange={e=>setSearch(e.target.value)}
              placeholder="Search posts, topics, users..."
              style={{
                width:"100%",boxSizing:"border-box",
                background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.1)",
                borderRadius:20,padding:"7px 14px 7px 34px",color:"#fff",fontSize:13,outline:"none"
              }}
            />
          </div>
        )}

        {/* Right actions */}
        <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          <button className="nav-btn" onClick={()=>setDarkMode(!darkMode)} style={{
            background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.1)",
            borderRadius:20,padding:"6px 12px",color:"#fff",cursor:"pointer",fontSize:14,transition:"background 0.2s"
          }}>{darkMode?"☀️":"🌙"}</button>

          {user && (
            <div style={{position:"relative"}}>
              <button onClick={()=>setShowMenu(!showMenu)} style={{
                display:"flex",alignItems:"center",gap:8,
                background:"rgba(255,255,255,0.08)",border:"1px solid rgba(255,255,255,0.13)",
                borderRadius:24,padding:"4px 12px 4px 4px",cursor:"pointer",transition:"all 0.2s"
              }}>
                <Avatar photo={user.photo} name={user.name} uid={user.uid} size={30}/>
                <span style={{color:"#fff",fontSize:13,fontWeight:600}}>{user.name.split(" ")[0]}</span>
                <span style={{color:"rgba(255,255,255,0.4)",fontSize:9}}>▼</span>
              </button>
              {showMenu && (
                <>
                  <div style={{position:"fixed",inset:0,zIndex:998}} onClick={()=>setShowMenu(false)}/>
                  <div style={{
                    position:"absolute",right:0,top:42,zIndex:999,
                    background:"rgba(12,6,28,0.97)",backdropFilter:"blur(20px)",
                    border:"1px solid rgba(255,255,255,0.1)",borderRadius:16,padding:8,minWidth:200,
                    boxShadow:"0 16px 56px rgba(0,0,0,0.5)"
                  }}>
                    <div style={{padding:"10px 14px",borderBottom:"1px solid rgba(255,255,255,0.07)"}}>
                      <div style={{fontWeight:700,fontSize:14,color:"#fff"}}>{user.name}</div>
                      <div style={{fontSize:12,color:"rgba(255,255,255,0.4)",marginTop:2}}>{user.email}</div>
                    </div>
                    <div style={{padding:"6px 0"}}>
                      <button onClick={handleLogout} style={{
                        width:"100%",padding:"9px 14px",background:"none",border:"none",
                        color:"#f87171",cursor:"pointer",fontSize:13,textAlign:"left",
                        borderRadius:8,fontWeight:600,transition:"background 0.15s"
                      }} onMouseEnter={e=>e.target.style.background="rgba(239,68,68,0.12)"}
                         onMouseLeave={e=>e.target.style.background="none"}>
                        🚪 Sign out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* ━━━━ PAGE CONTENT ━━━━ */}
      <div style={{position:"relative",zIndex:1}}>

        {/* Not configured */}
        {!configured && authReady && (
          <div style={{padding:"0 16px"}}>
            <SetupBanner />
          </div>
        )}

        {/* Loading auth */}
        {configured && !authReady && (
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:"80vh",gap:16}}>
            <Spinner size={32} color={ACCENT}/> <span style={{color:"rgba(255,255,255,0.5)"}}>Connecting…</span>
          </div>
        )}

        {/* ━━ LANDING ━━ */}
        {authReady && configured && !user && (
          <div style={{
            minHeight:"calc(100vh - 60px)",display:"flex",flexDirection:"column",
            alignItems:"center",justifyContent:"center",padding:"60px 20px",
            textAlign:"center",animation:"fadeUp 0.7s ease"
          }}>
            {/* Pill badge */}
            <div style={{
              display:"inline-flex",alignItems:"center",gap:8,
              background:`rgba(168,85,247,0.14)`,border:`1px solid ${ACCENT}44`,
              borderRadius:20,padding:"6px 18px",marginBottom:36,fontSize:13,
              color:"rgba(255,255,255,0.8)"
            }}>
              <span style={{width:7,height:7,borderRadius:"50%",background:ACCENT,display:"inline-block",animation:"pulse 2s infinite"}}/>
              Real-time community knowledge base
            </div>

            {/* Headline */}
            <h1 style={{
              fontFamily:"'Syne',sans-serif",fontWeight:900,margin:"0 0 24px",
              fontSize:"clamp(40px,7vw,82px)",lineHeight:1.05,letterSpacing:-2,
              background:`linear-gradient(135deg,#fff 0%,#e9d5ff 45%,${ORANGE} 100%)`,
              WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"
            }}>
              Interview Preparation<br/>Diary
            </h1>

            <p style={{
              fontSize:"clamp(15px,2.2vw,19px)",color:"rgba(255,255,255,0.55)",
              maxWidth:500,lineHeight:1.75,margin:"0 0 52px"
            }}>
              Share questions, document experiences, and learn from a community of developers preparing for their next big interview.
            </p>

            {/* Stats row */}
            <div style={{display:"flex",gap:48,marginBottom:60,flexWrap:"wrap",justifyContent:"center"}}>
              {[["🧑‍💻","2.4k+","Learners"],["📝","840+","Experiences"],["❤️","12k+","Likes given"]].map(([icon,num,label])=>(
                <div key={label} style={{textAlign:"center"}}>
                  <div style={{fontSize:24,marginBottom:4}}>{icon}</div>
                  <div style={{fontFamily:"'Syne',sans-serif",fontSize:30,fontWeight:900,
                    background:`linear-gradient(135deg,${ACCENT},${ORANGE})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>{num}</div>
                  <div style={{fontSize:13,color:"rgba(255,255,255,0.38)",marginTop:2}}>{label}</div>
                </div>
              ))}
            </div>

            {/* Google button */}
            <button className="btn-goog" onClick={handleGoogleLogin} disabled={loginLoading} style={{
              display:"flex",alignItems:"center",gap:14,
              background: loginLoading ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.96)",
              border:"none",borderRadius:50,padding:"15px 36px",
              fontSize:16,fontWeight:700,cursor: loginLoading ? "default" : "pointer",
              color:"#1a1a2e",boxShadow:`0 8px 32px ${ACCENT}33`,
              transition:"all 0.3s ease",letterSpacing:0.2
            }}>
              {loginLoading ? <Spinner size={22} color="#1a1a2e"/> : (
                <svg width="22" height="22" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.35-8.16 2.35-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
              )}
              {loginLoading ? "Signing in…" : "Continue with Google"}
            </button>

            <p style={{marginTop:18,fontSize:12,color:"rgba(255,255,255,0.25)"}}>
              Free forever · No credit card · Join 2,400+ learners
            </p>

            {/* Feature cards */}
            <div style={{marginTop:80,display:"flex",gap:16,flexWrap:"wrap",justifyContent:"center",maxWidth:760}}>
              {[
                {icon:"💬",title:"Share Experiences",desc:"Document your real interview experiences to help others prepare."},
                {icon:"🏷️",title:"Tag & Filter",desc:"Organize by technology: #DB2 #COBOL #CICS #JCL and more."},
                {icon:"⚡",title:"Real-time Feed",desc:"Posts appear instantly. No refresh needed. Live community."},
              ].map(f=>(
                <div key={f.title} style={{
                  ...glass(0.06),borderRadius:18,padding:"22px 20px",maxWidth:220,textAlign:"left",
                  transition:"transform 0.2s"
                }}
                  onMouseEnter={e=>e.currentTarget.style.transform="translateY(-4px)"}
                  onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}
                >
                  <div style={{fontSize:28,marginBottom:10}}>{f.icon}</div>
                  <div style={{fontWeight:700,fontSize:15,marginBottom:6}}>{f.title}</div>
                  <div style={{fontSize:13,color:"rgba(255,255,255,0.5)",lineHeight:1.6}}>{f.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ━━ FEED ━━ */}
        {authReady && configured && user && (
          <div style={{maxWidth:700,margin:"0 auto",padding:"28px 16px",animation:"fadeUp 0.5s ease"}}>

            {/* Welcome strip */}
            <div style={{
              ...glass(0.09),borderRadius:20,padding:"18px 22px",marginBottom:22,
              display:"flex",alignItems:"center",gap:14,
              border:`1px solid ${ACCENT}25`
            }}>
              <Avatar photo={user.photo} name={user.name} uid={user.uid} size={46}/>
              <div style={{flex:1}}>
                <div style={{fontWeight:700,fontSize:17}}>Hey {user.name.split(" ")[0]}! 👋</div>
                <div style={{color:"rgba(255,255,255,0.48)",fontSize:13,marginTop:2}}>
                  Share your knowledge — it helps someone crack their next interview
                </div>
              </div>
              <div style={{
                background:`linear-gradient(135deg,${ACCENT}22,${ORANGE}22)`,
                border:`1px solid ${ACCENT}33`,borderRadius:12,
                padding:"6px 14px",fontSize:12,fontWeight:700,color:ACCENT,whiteSpace:"nowrap"
              }}>
                🔴 Live
              </div>
            </div>

            {/* ── POST CREATOR ── */}
            <div style={{
              ...glass(0.09),borderRadius:22,padding:"22px",marginBottom:24,
              boxShadow:`0 12px 48px rgba(0,0,0,0.25)`,border:`1px solid rgba(255,255,255,0.12)`
            }}>
              <div style={{display:"flex",gap:14}}>
                <Avatar photo={user.photo} name={user.name} uid={user.uid} size={44}/>
                <div style={{flex:1}}>
                  <textarea
                    value={postText} onChange={e=>setPostText(e.target.value)}
                    placeholder="Write an interview question, preparation note, or share your experience…&#10;&#10;Type #tags to auto-categorize (e.g. #DB2 #COBOL #Experience)"
                    rows={4}
                    onKeyDown={e=>{if(e.key==="Enter"&&e.ctrlKey){handlePost();}}}
                    style={{
                      width:"100%",boxSizing:"border-box",
                      background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",
                      borderRadius:16,padding:"13px 15px",color:"#fff",fontSize:14,lineHeight:1.75,
                      outline:"none",transition:"border-color 0.2s",fontFamily:"'DM Sans',sans-serif"
                    }}
                    onFocus={e=>e.target.style.borderColor=`${ACCENT}66`}
                    onBlur={e=>e.target.style.borderColor="rgba(255,255,255,0.1)"}
                  />

                  {/* Quick tag pills */}
                  <div style={{marginTop:12,marginBottom:14}}>
                    <div style={{fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.35)",marginBottom:8,textTransform:"uppercase",letterSpacing:0.8}}>
                      Quick tags
                    </div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {TAG_OPTIONS.map(t=>(
                        <Chip key={t} label={t} active={selTags.includes(t)} onClick={()=>toggleTag(t)} small/>
                      ))}
                    </div>
                  </div>

                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:12,color:"rgba(255,255,255,0.28)"}}>
                      {postText.length > 0 ? `${postText.length} chars · Ctrl+Enter to post` : "Be helpful. Be honest. Be kind."}
                    </span>
                    <button className="post-btn" onClick={handlePost}
                      disabled={!postText.trim()||posting}
                      style={{
                        background: postText.trim()
                          ? `linear-gradient(135deg,${ACCENT},${PINK},${ORANGE})`
                          : "rgba(255,255,255,0.1)",
                        border:"none",borderRadius:24,padding:"9px 26px",
                        color:"#fff",fontSize:14,fontWeight:700,cursor:postText.trim()?"pointer":"default",
                        transition:"all 0.2s",display:"flex",alignItems:"center",gap:8,letterSpacing:0.3
                      }}>
                      {posting ? <><Spinner size={14}/> Posting…</> : "Post ✨"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ── FILTER BAR ── */}
            <div style={{marginBottom:20}}>
              <div style={{display:"flex",gap:7,flexWrap:"wrap",alignItems:"center"}}>
                <span style={{fontSize:12,color:"rgba(255,255,255,0.35)",marginRight:4}}>Filter by:</span>
                <Chip label="All" active={!filterTag} onClick={()=>setFilterTag(null)}/>
                {TAG_OPTIONS.map(t=>(
                  <Chip key={t} label={t} active={filterTag===t}
                    onClick={()=>setFilterTag(filterTag===t ? null : t)}/>
                ))}
              </div>
            </div>

            {/* ── FEED ── */}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
              <div style={{fontSize:13,color:"rgba(255,255,255,0.42)"}}>
                {filteredPosts.length} post{filteredPosts.length!==1?"s":""}
                {filterTag ? ` tagged ${filterTag}` : ""}{search ? ` matching "${search}"` : ""}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,fontSize:12,color:`${SUCCESS}`}}>
                <span style={{width:6,height:6,borderRadius:"50%",background:SUCCESS,display:"inline-block",animation:"pulse 2s infinite"}}/>
                Live updates
              </div>
            </div>

            {filteredPosts.length === 0 && (
              <div style={{
                ...glass(0.05),borderRadius:20,padding:"60px 24px",
                textAlign:"center",border:"1px dashed rgba(255,255,255,0.1)"
              }}>
                <div style={{fontSize:44,marginBottom:14}}>{search||filterTag?"🔍":"✍️"}</div>
                <div style={{color:"rgba(255,255,255,0.45)",fontSize:15,marginBottom:8}}>
                  {search||filterTag ? "No posts match your filter." : "No posts yet."}
                </div>
                <div style={{color:"rgba(255,255,255,0.28)",fontSize:13}}>
                  {search||filterTag ? "Try a different search or tag." : "Be the first to share!"}
                </div>
              </div>
            )}

            {filteredPosts.map(post=>(
              <PostCard key={post.id} post={post} currentUser={user}
                onLike={handleLike} onAddComment={handleAddComment}/>
            ))}

            {filteredPosts.length > 0 && (
              <div style={{textAlign:"center",padding:"32px 0",color:"rgba(255,255,255,0.2)",fontSize:13}}>
                ✦ You've reached the end · Keep sharing! ✦
              </div>
            )}
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type}/>}
    </div>
  );
}
