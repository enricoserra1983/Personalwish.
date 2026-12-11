"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gift, LoaderCircle, Eye, EyeOff, MailCheck, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signup");
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [signupEmailSent, setSignupEmailSent] = useState(false);

  useEffect(() => {
    try {
      const savedEmail = window.localStorage.getItem("personalwish-remembered-email");
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
      if (new URLSearchParams(window.location.search).get("accountDeleted") === "1") {
        setMessage("Il tuo account PersonalWish è stato eliminato definitivamente.");
      }
    } catch {}
  }, []);

  function getInviteId() {
    const value = new URLSearchParams(window.location.search).get("invite");
    return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null;
  }

  async function sendInviteRequest() {
    const inviterId = getInviteId();
    if (!inviterId) return;
    const { error } = await createClient().rpc("send_friend_request", { p_recipient_id: inviterId, p_share_token: null });
    if (error && !error.message.toLowerCase().includes("siete già amici")) throw error;
  }

  function getNextPath() {
    const requested = new URLSearchParams(window.location.search).get("next");
    return requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/";
  }

  function changeMode(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
    setSignupEmailSent(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const supabase = createClient();
    const nextPath = getNextPath();

    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (resetError) throw resetError;
        setMessage("Se l'indirizzo è associato a un account, riceverai un'email con il link per reimpostare la password. Controlla anche la cartella spam.");
      } else if (mode === "signup") {
        if (!birthDate) throw new Error("Inserisci la tua data di nascita per verificare il requisito dei 18 anni.");
        const birth = new Date(`${birthDate}T00:00:00`);
        const today = new Date();
        const adultDate = new Date(birth);
        adultDate.setFullYear(adultDate.getFullYear() + 18);
        if (Number.isNaN(birth.getTime()) || adultDate > today) throw new Error("Per creare un account MyPersonalWish devi aver compiuto 18 anni.");
        const username = name.trim();
        if (!/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(username) || username.length < 3 || username.length > 30) {
          throw new Error("Inserisci un nome da 3 a 30 caratteri, usando lettere e spazi.");
        }
        const { data: usernameAvailable, error: usernameError } = await supabase.rpc("is_username_available", { p_username: username });
        if (usernameError) throw usernameError;
        if (!usernameAvailable) throw new Error("Questo nome utente è già utilizzato. Scegline un altro.");
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: name.trim(), display_name: name.trim(), birth_date: birthDate, birth_date_for_age_check: birthDate },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}${getInviteId() ? `&invite=${encodeURIComponent(getInviteId()!)}` : ""}`,
          },
        });
        if (authError) throw authError;
        if (data.session) {
          await sendInviteRequest();
          router.replace(nextPath);
          router.refresh();
        } else {
          setSignupEmailSent(true);
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        try {
          if (rememberMe) window.localStorage.setItem("personalwish-remembered-email", email.trim());
          else window.localStorage.removeItem("personalwish-remembered-email");
        } catch {}
        await sendInviteRequest();
        router.replace(nextPath);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Si è verificato un errore. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  const isForgot = mode === "forgot";

  if (signupEmailSent) {
    return (
      <main className="authShell">
        <section className="authCard authConfirmation">
          <Link href="/" className="authBrand">
            <img src="/mypersonalwish-logo-horizontal.png" alt="MyPersonalWish" />
          </Link>
          <div className="authConfirmationIcon"><MailCheck size={34} strokeWidth={1.8} /></div>
          <h1>Controlla la tua email!</h1>
          <p className="authIntro">Ti abbiamo inviato un'email di conferma a:</p>
          <p className="authConfirmationEmail">{email}</p>
          <p className="authConfirmationText">
            Per completare la registrazione su MyPersonalWish, apri il messaggio che ti abbiamo inviato e clicca sul link di conferma.
          </p>
          <div className="authConfirmationHint">
            <strong>Non trovi l'email?</strong>
            <span>Controlla anche la cartella Spam o Posta indesiderata. Potrebbero essere necessari alcuni minuti per riceverla.</span>
          </div>
          <button type="button" className="authSubmit authConfirmationBack" onClick={() => changeMode("login")}>
            <ArrowLeft size={17} /> Torna all'accesso
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="authShell">
      <section className="authCard">
        <Link href="/" className="authBrand">
          <img src="/mypersonalwish-logo-horizontal.png" alt="MyPersonalWish" />
        </Link>
        <h1>{isForgot ? "Recupera la password" : mode === "signup" ? "Crea il tuo account" : "Bentornato"}</h1>
        <p className="authIntro">
          {isForgot
            ? "Inserisci l'email del tuo account: ti invieremo un link per scegliere una nuova password."
            : mode === "signup"
              ? "Registrati per creare liste e condividerle con chi vuoi."
              : "Accedi per gestire le tue liste e prenotare i regali."}
        </p>

        {!isForgot && (
          <div className="authTabs">
            <button type="button" className={mode === "signup" ? "selected" : ""} onClick={() => changeMode("signup")}>Registrati</button>
            <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => changeMode("login")}>Accedi</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="authForm">
          {mode === "signup" && (
            <>
              <label>
                Nome utente
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Mario Rossi" required autoComplete="off" name="personalwish-display-name" />
              </label>
              <label>
                Data di nascita
                <input type="date" value={birthDate} onChange={e => setBirthDate(e.target.value)} required max={new Date().toISOString().slice(0,10)} autoComplete="bday" />
              </label>
              <p className="authFoot">La registrazione è riservata a chi ha compiuto 18 anni. La data viene usata per il controllo dell’età e rimossa dai metadati dell’account.</p>
            </>
          )}
          <label>
            Email
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nome@esempio.it" required autoComplete="email" />
          </label>
          {!isForgot && (
            <label>
              Password
              <div className="passwordInputWrap"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === "signup" ? "Almeno 8 caratteri" : "La tua password"} required minLength={mode === "signup" ? 8 : 6} autoComplete={mode === "signup" ? "new-password" : "current-password"} name={mode === "signup" ? "new-password" : "current-password"} /><button type="button" className="passwordVisibilityButton" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword ? "Nascondi password" : "Mostra password"} aria-pressed={showPassword}>{showPassword ? <Eye size={18}/> : <EyeOff size={18}/>}</button></div>
            </label>
          )}

          {mode === "login" && (
            <>
              <label className="rememberLogin"><input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} /><span>Ricordami su questo dispositivo</span></label>
              <button type="button" className="textButton" onClick={() => changeMode("forgot")}>Password dimenticata?</button>
            </>
          )}
          {error && <p className="authError" role="alert">{error}</p>}
          {message && <p className="authMessage" role="status">{message}</p>}
          <button className="authSubmit" type="submit" disabled={busy}>
            {busy
              ? <><LoaderCircle size={17} /> Attendi...</>
              : isForgot ? "Invia il link di recupero" : mode === "signup" ? "Crea account" : "Accedi"}
          </button>
        </form>

        {isForgot ? (
          <button type="button" className="textButton" onClick={() => changeMode("login")}>Torna all'accesso</button>
        ) : (
          <p className="authFoot">Puoi consultare una lista condivisa anche senza account. Per creare liste e prenotare un regalo è necessario accedere.</p>
        )}
      </section>
    </main>
  );
}
