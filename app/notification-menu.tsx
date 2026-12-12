"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Gift, Users, UserPlus, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Notice = {
  id: string; type: string; title: string; body: string | null;
  wishlist_id: string | null; created_at: string; read_at: string | null;
  actor_name?: string | null;
};

export default function NotificationMenu({ unreadCount }: { unreadCount: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  async function load() {
    setLoading(true);
    const { data, error } = await createClient().rpc("get_my_notifications", { p_limit: 8 });
    if (!error) setItems((data || []) as Notice[]);
    setLoading(false);
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) await load();
  }

  async function openNotice(item: Notice) {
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
    {open && <section role="dialog" aria-label="Notifiche recenti" style={{
      position:"absolute",zIndex:200,right:0,top:"calc(100% + 12px)",width:"min(360px,calc(100vw - 28px))",
      background:"#fff",border:"1px solid #e9e4ef",borderRadius:16,boxShadow:"0 16px 45px rgba(35,24,52,.18)",overflow:"hidden",color:"#29243b"
    }}>
      <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 16px",borderBottom:"1px solid #eeeaf4"}}>
        <strong style={{fontSize:14}}>Notifiche {unreadCount > 0 ? `(${unreadCount})` : ""}</strong>
        {unreadCount > 0 && <button onClick={markAll} style={{background:"none",color:"#7956c8",fontSize:11,fontWeight:700}}>Segna lette</button>}
      </header>
      {loading ? <div style={{padding:24,textAlign:"center",color:"#888397"}}><LoaderCircle size={20}/></div> :
        items.length ? <div style={{maxHeight:390,overflowY:"auto"}}>
          {items.map(item => <button key={item.id} onClick={() => void openNotice(item)} disabled={busy===item.id}
            style={{display:"flex",gap:11,alignItems:"flex-start",width:"100%",padding:"13px 15px",textAlign:"left",background:item.read_at?"#fff":"#f8f5fc",borderBottom:"1px solid #f0edf4",color:"#29243b"}}>
            <span style={{color:"#7956c8",paddingTop:2}}>{item.type==="friend_request"||item.type==="friend_accepted"?<UserPlus size={18}/>:item.type==="list_participant"?<Users size={18}/>:<Gift size={18}/>}</span>
            <span style={{minWidth:0,flex:1}}><b style={{display:"block",fontSize:12,lineHeight:1.4}}>{item.title}</b><span style={{display:"block",fontSize:11,color:"#777286",lineHeight:1.45,marginTop:3}}>{item.body}</span><small style={{display:"block",fontSize:10,color:"#9a93a3",marginTop:5}}>{new Date(item.created_at).toLocaleString("it-IT",{dateStyle:"short",timeStyle:"short"})}</small></span>
            {!item.read_at && <i style={{width:7,height:7,borderRadius:"50%",background:"#7956c8",marginTop:5,flexShrink:0}}/>}
          </button>)}
        </div> : <p style={{padding:22,textAlign:"center",fontSize:12,color:"#888397"}}>Non hai nuove notifiche.</p>}
      <button onClick={()=>{setOpen(false);router.push("/notifiche");}} style={{width:"100%",padding:13,background:"#faf8fd",color:"#7956c8",fontWeight:700,fontSize:12,borderTop:"1px solid #eeeaf4"}}>Apri tutte le notifiche</button>
    </section>}
  </div>;
}
