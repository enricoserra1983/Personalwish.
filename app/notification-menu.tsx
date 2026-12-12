"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Bell, Gift, Users, UserPlus, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Notice = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  wishlist_id: string | null;
  created_at: string;
  read_at: string | null;
  friend_request_id: string | null;
};

export default function NotificationMenu({ unreadCount }: { unreadCount: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [menuPosition, setMenuPosition] = useState({ top: 80, right: 12 });
  const wrap = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const close = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!wrap.current?.contains(target as Node) && !target?.closest?.("[data-notification-menu]")) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    const { data, error } = await createClient().rpc("get_my_notifications", { p_limit: 8 });
    if (error) setError("Impossibile caricare le notifiche.");
    else setItems((data || []) as Notice[]);
    setLoading(false);
  }

  async function toggle() {
    const next = !open;
    if (next && wrap.current) {
      const rect = wrap.current.getBoundingClientRect();
      setMenuPosition({
        top: Math.min(rect.bottom + 10, Math.max(12, window.innerHeight - 160)),
        right: Math.max(12, window.innerWidth - rect.right)
      });
    }
    setOpen(next);
    if (next) await load();
  }

  async function openNotice(item: Notice) {
    if (item.type === "friend_request") {
      setOpen(false);
      router.push("/notifiche");
      return;
    }
    setBusy(item.id);
    if (!item.read_at) {
      const { error } = await createClient().rpc("mark_my_notifications_read", { p_notification_id: item.id });
      if (error) { setBusy(null); return; }
      setItems(current => current.map(n => n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n));
    }
    setOpen(false);
    if (item.wishlist_id && (item.type === "item_reserved" || item.type === "item_purchased")) {
      router.push("/?wishlist=" + encodeURIComponent(item.wishlist_id));
      return;
    }
    if (item.wishlist_id) {
      const { data } = await createClient().from("wishlists").select("share_token").eq("id", item.wishlist_id).maybeSingle();
      if (data?.share_token) { router.push("/lista/" + data.share_token); return; }
    }
    router.push("/notifiche");
  }

  async function answerFriendRequest(item: Notice, accept: boolean) {
    if (!item.friend_request_id) {
      setError("Richiesta non disponibile. Apri il centro notifiche per verificare lo stato.");
      return;
    }
    setBusy(item.id);
    setError("");
    const { error } = await createClient().rpc("respond_friend_request", {
      p_request_id: item.friend_request_id,
      p_accept: accept
    });
    if (error) {
      setError("Non è stato possibile aggiornare la richiesta. Riprova dal centro notifiche.");
      setBusy(null);
      return;
    }
    await load();
    setBusy(null);
  }

  async function markAll() {
    const { error } = await createClient().rpc("mark_my_notifications_read", { p_notification_id: null });
    if (!error) setItems(current => current.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
  }

  return <div ref={wrap} style={{ position: "relative", flexShrink: 0 }}>
    <button type="button" onClick={toggle} className="notificationQuickLink"
      aria-label={unreadCount ? `Notifiche: ${unreadCount} non lette` : "Notifiche"}
      aria-expanded={open} title="Notifiche" style={{ position: "relative" }}>
      <Bell size={19}/>
      {unreadCount > 0 && <span style={{ position:"absolute",right:-7,top:-7,minWidth:18,height:18,padding:"0 5px",borderRadius:99,background:"#d9485f",color:"#fff",fontSize:10,fontWeight:800,display:"grid",placeItems:"center",border:"2px solid #fff" }}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
    </button>
    {open && typeof document !== "undefined" && createPortal(<section data-notification-menu role="dialog" aria-label="Notifiche recenti" style={{
      position:"fixed",zIndex:9999,right:menuPosition.right,top:menuPosition.top,
      width:"min(360px, calc(100vw - 24px))",maxHeight:"calc(100dvh - 100px)",
      background:"#fff",border:"1px solid #e9e4ef",borderRadius:14,
      boxShadow:"0 12px 32px rgba(35,24,52,.16)",overflow:"hidden",color:"#29243b",
      display:"flex",flexDirection:"column",boxSizing:"border-box"
    }}>
      <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"11px 13px",borderBottom:"1px solid #eeeaf4",flexShrink:0}}>
        <strong style={{fontSize:13}}>Notifiche {unreadCount > 0 ? `(${unreadCount})` : ""}</strong>
        {unreadCount > 0 && <button onClick={markAll} style={{background:"none",color:"#7956c8",fontSize:11,fontWeight:700,padding:5}}>Segna lette</button>}
      </header>
      {error && <p style={{margin:0,padding:"8px 13px",fontSize:11,color:"#b54755"}}>{error}</p>}
      {loading ? <div style={{padding:18,textAlign:"center",color:"#888397"}}><LoaderCircle size={19}/></div> :
        items.length ? <div style={{maxHeight:"min(55dvh, 390px)",overflowY:"auto"}}>
          {items.map(item => <div key={item.id} style={{padding:"10px 12px",background:item.read_at?"#fff":"#f8f5fc",borderBottom:"1px solid #f0edf4"}}>
            <button type="button" onClick={() => void openNotice(item)} disabled={busy===item.id}
              style={{display:"flex",gap:9,alignItems:"flex-start",width:"100%",padding:0,textAlign:"left",background:"transparent",color:"#29243b",border:0}}>
              <span style={{color:"#7956c8",paddingTop:2,flexShrink:0}}>{item.type==="friend_request"||item.type==="friend_accepted"?<UserPlus size={17}/>:item.type==="list_participant"?<Users size={17}/>:<Gift size={17}/>}</span>
              <span style={{minWidth:0,flex:1}}>
                <b style={{display:"block",fontSize:12,lineHeight:1.35}}>{item.title}</b>
                <span style={{display:"block",fontSize:11,color:"#777286",lineHeight:1.4,marginTop:2}}>{item.body}</span>
                <small style={{display:"block",fontSize:10,color:"#9a93a3",marginTop:4}}>{new Date(item.created_at).toLocaleString("it-IT",{dateStyle:"short",timeStyle:"short"})}</small>
              </span>
              {!item.read_at && <i style={{width:7,height:7,borderRadius:"50%",background:"#7956c8",marginTop:5,flexShrink:0}}/>}
            </button>
            {item.type === "friend_request" && item.friend_request_id && <div style={{display:"flex",gap:7,margin:"8px 0 0 26px"}}>
              <button type="button" disabled={busy===item.id} onClick={() => void answerFriendRequest(item,true)}
                style={{padding:"6px 12px",border:0,borderRadius:7,background:"#eee8fb",color:"#6747b2",fontSize:11,fontWeight:700}}>Accetta</button>
              <button type="button" disabled={busy===item.id} onClick={() => void answerFriendRequest(item,false)}
                style={{padding:"6px 12px",border:0,borderRadius:7,background:"#f6f2f2",color:"#8d7373",fontSize:11,fontWeight:700}}>Rifiuta</button>
            </div>}
          </div>)}
        </div> : <p style={{padding:18,textAlign:"center",fontSize:11,color:"#888397"}}>Non hai nuove notifiche.</p>}
      <button onClick={()=>{setOpen(false);router.push("/notifiche");}} style={{width:"100%",padding:11,background:"#faf8fd",color:"#7956c8",fontWeight:700,fontSize:11,border:0,borderTop:"1px solid #eeeaf4",flexShrink:0}}>Apri tutte le notifiche</button>
    </section>, document.body)}
  </div>;
}
