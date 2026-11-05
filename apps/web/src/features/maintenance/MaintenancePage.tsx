import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FontAwesomeIcon } from "../../components/Icon";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faComments, faUser, faLock, faRightToBracket, faShieldHalved, faRotate,
  faCheck, faXmark, faLink, faHashtag, faAt, faCodeBranch,
  faPaperPlane, faPlay, faSignal, faEnvelope,
} from "@fortawesome/free-solid-svg-icons";
import { api } from "../../lib/api";
import { applyLogin } from "../../hooks/useAuth";
import { apiErrorMessage } from "../../lib/swal";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import type { MaintenanceLinkIcon, MaintenanceStatus } from "./useMaintenance";
import "./MaintenancePage.scss";
import { SiteLogo } from "../../components/SiteLogo";
import { useDateTime } from "../../lib/datetime";

/**
 * The footer links carry an icon *key*, never a class name: the app imports
 * FontAwesome icons individually (no CSS kit), so the client decides what each
 * key draws. Brand marks are stood in for with solid icons, the same way the
 * profile fields do it — a brands pack is not worth the bundle for nine links.
 */
const LINK_ICONS: Record<MaintenanceLinkIcon, IconDefinition> = {
  link:     faLink,
  discord:  faHashtag,
  x:        faAt,
  github:   faCodeBranch,
  mastodon: faComments,
  telegram: faPaperPlane,
  youtube:  faPlay,
  status:   faSignal,
  email:    faEnvelope,
};

const pad = (n: number) => String(n).padStart(2, "0");

interface Props {
  status: MaintenanceStatus;
  /** True when a user is signed in but their account can't bypass maintenance. */
  blocked: boolean;
  onSignedIn: () => void;
}

export function MaintenancePage({ status, blocked, onSignedIn }: Props) {
  const { t } = useTranslation("common");
  const dt = useDateTime();
  const { data: siteConfig } = useSiteConfig();
  const [signInOpen, setSignInOpen] = useState(false);

  const etaMs = useMemo(() => {
    if (!status.eta) return null;
    const ms = new Date(status.eta).getTime();
    return Number.isNaN(ms) ? null : ms;
  }, [status.eta]);

  // One-second tick, only while there is a countdown left to draw.
  const [now, setNow] = useState(() => Date.now());
  const countdownWanted = status.countdown && etaMs !== null;
  useEffect(() => {
    if (!countdownWanted) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [countdownWanted]);

  const left = etaMs !== null ? Math.max(0, etaMs - now) : 0;
  const showCountdown = countdownWanted && left > 0;
  const backOnline = etaMs !== null
    ? dt.time(etaMs)
    : null;

  const { mode, steps, currentStep, label, percent } = status.progress;
  const showSteps = mode === "steps" && steps.length > 0;
  const showBar   = mode === "bar" && percent > 0;
  // A locked-out account always gets a way in, even with the footer link hidden.
  const showStaffLink = status.staffLink || blocked;

  const hasWork = showSteps || showBar;
  const hasServices = status.services.length > 0;
  const hh = pad(Math.floor(left / 3_600_000));
  const mm = pad(Math.floor(left / 60_000) % 60);
  const ss = pad(Math.floor(left / 1000) % 60);

  return (
    <main className={`mt mt--bg-${status.background}`}>
      <div className="mt__bg" aria-hidden="true" />

      {/* The site is still here, only paused: its outline stays behind the sheet. */}
      <header className="mt__bar">
        <div className="mt__brand">
          <SiteLogo size={34} imgClassName="mt__logo-img"
            wordmark={<span className="mt__wordmark">{siteConfig?.siteName || "Xentium"}</span>} />
        </div>
        <div className="mt__barghost" aria-hidden="true"><i /><i /><i /><i /></div>
      </header>
      <div className="mt__ghost" aria-hidden="true">
        {[0, 1, 2].map((n) => (
          <div key={n} className="mt__ghostcard"><i /><i /><i /><b /></div>
        ))}
      </div>

      <section className="mt-sheet">
        <div className="mt-sheet__inner">
          <div className="mt-sheet__top">
            <span className="mt-badge"><i />{t("maintenance.badge")}</span>
            {status.autoRefresh && (
              <span className="mt-selfupdate">
                <FontAwesomeIcon icon={faRotate} />{t("maintenance.autoUpdates")}
              </span>
            )}
          </div>

          <div className="mt-sheet__lede">
            <div className="mt-sheet__words">
              <h1 className="mt-sheet__title">{status.title || t("maintenance.defaultTitle")}</h1>
              <p className="mt-sheet__lead">{status.message || t("maintenance.defaultMessage")}</p>
            </div>
            {showCountdown && (
              <div className="mt-countdown">
                <div
                  className="mt-countdown__clock"
                  role="timer"
                  aria-label={`${hh} ${t("maintenance.hours")}, ${mm} ${t("maintenance.minutes")}, ${ss} ${t("maintenance.seconds")}`}
                >
                  {hh}:{mm}:{ss}
                </div>
                {backOnline && (
                  <div className="mt-countdown__eta">{t("maintenance.backOnlineAround", { time: backOnline })}</div>
                )}
              </div>
            )}
          </div>

          {(hasWork || hasServices) && (
            <div className={`mt-sheet__facts${hasWork && hasServices ? " is-two" : ""}`}>
              {showSteps && (
                <div>
                  <div className="mt-block__head">
                    <h2 className="mt-block__title">{t("maintenance.whatWereDoing")}</h2>
                    <span className="mt-block__aside">
                      {t("maintenance.stepCaption", { current: currentStep, total: steps.length })}
                    </span>
                  </div>
                  <ol className="mt-steps">
                    {steps.map((name, i) => {
                      const n = i + 1;
                      const state = n < currentStep ? "done" : n === currentStep ? "current" : "todo";
                      return (
                        <li key={`${n}-${name}`} className={`mt-step is-${state}`}>
                          <span className="mt-step__dot">
                            {state === "done" && <FontAwesomeIcon icon={faCheck} />}
                            {state === "current" && <span className="mt-step__pip" />}
                          </span>
                          <span className="mt-step__name">{name}</span>
                          <span className="mt-step__state">
                            {state === "current" ? t("maintenance.stepInProgress")
                              : state === "done" ? t("maintenance.stepDone")
                              : t("maintenance.stepQueued")}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {showBar && (
                <div>
                  <div className="mt-block__head">
                    <h2 className="mt-block__title">{label || t("maintenance.stepInProgress")}</h2>
                    <span className="mt-block__aside">{percent}%</span>
                  </div>
                  <div className="mt-bar"><div className="mt-bar__fill" style={{ width: `${percent}%` }} /></div>
                </div>
              )}

              {hasServices && (
                <div>
                  <div className="mt-block__head">
                    <h2 className="mt-block__title">{t("maintenance.affectedServices")}</h2>
                  </div>
                  <ul className="mt-svcs">
                    {status.services.map((s, i) => (
                      <li key={`${i}-${s.name}`} className="mt-svc">
                        <span className="mt-svc__name">{s.name}</span>
                        <span className={`mt-svc__state is-${s.status}`}>
                          <i />{t(`maintenance.service.${s.status}`)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {blocked && <div className="mt-notice">{t("maintenance.notAuthorized")}</div>}

          {(status.links.length > 0 || showStaffLink || status.autoRefresh) && (
            <div className="mt-sheet__foot">
              {status.links.length > 0 && (
                <nav className="mt-links" aria-label={t("maintenance.updatesLabel")}>
                  {status.links.map((l, i) => (
                    <a
                      key={`${i}-${l.url}`}
                      className="mt-links__a"
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FontAwesomeIcon icon={LINK_ICONS[l.icon] ?? faLink} />
                      {l.label || t(`maintenance.linkName.${l.icon}`)}
                    </a>
                  ))}
                </nav>
              )}
              {status.autoRefresh && <p className="mt-sheet__note">{t("maintenance.autoRefreshNote")}</p>}
              {showStaffLink && (
                <button type="button" className="mt-stafflink" onClick={() => setSignInOpen(true)}>
                  <FontAwesomeIcon icon={faLock} />{t("maintenance.staffSignIn")}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {signInOpen && (
        <StaffSignInDialog onClose={() => setSignInOpen(false)} onSignedIn={onSignedIn} />
      )}
    </main>
  );
}

/** Staff sign-in, in the app's own dialog shell. Kept out of the page body so
 *  the maintenance screen reads as a status page first and a login second. */
function StaffSignInDialog({ onClose, onSignedIn }: { onClose: () => void; onSignedIn: () => void }) {
  const { t } = useTranslation("common");
  const { data: siteConfig } = useSiteConfig();
  // The way in the admin chose (ACP → Settings → Login), as the main sign-in form asks it.
  const loginMethod = siteConfig?.auth?.loginMethod ?? "email";
  const idLabel = t(loginMethod === "username" ? "maintenance.username"
    : loginMethod === "either" ? "maintenance.identifier" : "maintenance.email");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [requiresPin, setRequiresPin] = useState(false);
  // Two-factor sign-in: the password was right, the code finishes it.
  const [totpTicket, setTotpTicket] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      type LoginRes = { accessToken?: string; requiresPin?: boolean; requiresTotp?: boolean; ticket?: string };
      if (totpTicket) {
        const done = await api.post<LoginRes>("/auth/login/2fa", { ticket: totpTicket, code });
        await applyLogin(done.accessToken!);
        onSignedIn();
        return;
      }
      const body: Record<string, unknown> = { identifier, password };
      if (requiresPin) body.loginPin = pin;
      const res = await api.post<LoginRes>("/auth/login", body);
      if (res.requiresTotp && res.ticket) {
        setTotpTicket(res.ticket);
        setLoading(false);
        return;
      }
      if (res.requiresPin) {
        setRequiresPin(true);
        setLoading(false);
        return;
      }
      await applyLogin(res.accessToken!);
      onSignedIn();
    } catch (err) {
      setError(apiErrorMessage(err, t("maintenance.signInError")));
      if (totpTicket) {
        setCode("");
        // The step is gone (too slow, or too many wrong codes): start again.
        if ((err as { detail?: { error?: { code?: string } } }).detail?.error?.code === "XEC-AUTH-1073") setTotpTicket(null);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="mt-scrim" onClick={onClose} />
      <div className="mt-modal" role="dialog" aria-modal="true" aria-label={t("maintenance.teamAccess")}>
        <section className="mt-login">
          <button type="button" className="mt-login__x" onClick={onClose} aria-label={t("actions.close")}>
            <FontAwesomeIcon icon={faXmark} />
          </button>

          <div className="mt-login__head">
            <div className="mt-login__logo"><FontAwesomeIcon icon={faShieldHalved} /></div>
            <h2>{t("maintenance.teamAccess")}</h2>
            <p>{t("maintenance.signInToBypass")}</p>
          </div>

          {error && <div className="mt-notice mt-notice--error">{error}</div>}

          <form onSubmit={submit}>
            <div className="mt-field">
              <label htmlFor="mtIdentifier">{idLabel}</label>
              <div className="mt-inputwrap">
                <FontAwesomeIcon className="ic" icon={faUser} />
                <input id="mtIdentifier" type={loginMethod === "email" ? "email" : "text"} autoComplete="username" required autoFocus
                  value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={idLabel} />
              </div>
            </div>
            <div className="mt-field">
              <label htmlFor="mtPass">{t("maintenance.password")}</label>
              <div className="mt-inputwrap">
                <FontAwesomeIcon className="ic" icon={faLock} />
                <input id="mtPass" type="password" autoComplete="current-password" required
                  value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
            </div>
            {totpTicket && (
              <div className="mt-field">
                <label htmlFor="mtCode">{t("maintenance.code")}</label>
                <div className="mt-inputwrap">
                  <FontAwesomeIcon className="ic" icon={faShieldHalved} />
                  <input id="mtCode" autoComplete="one-time-code" required autoFocus maxLength={20}
                    value={code} onChange={(e) => setCode(e.target.value.trim())} placeholder="000000" />
                </div>
              </div>
            )}
            {requiresPin && (
              <div className="mt-field">
                <label htmlFor="mtPin">{t("maintenance.pin")}</label>
                <div className="mt-inputwrap">
                  <FontAwesomeIcon className="ic" icon={faLock} />
                  <input id="mtPin" inputMode="numeric" maxLength={4} required
                    value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" />
                </div>
              </div>
            )}
            <button className="mt-btn" type="submit" disabled={loading}>
              <FontAwesomeIcon icon={faRightToBracket} />
              {loading ? t("maintenance.signingIn") : t("maintenance.signIn")}
            </button>
          </form>

          <div className="mt-login__foot">
            <span><FontAwesomeIcon icon={faLock} />{t("maintenance.authorizedOnly")}</span>
            <button type="button" onClick={onClose}>{t("actions.cancel")}</button>
          </div>
        </section>
      </div>
    </>
  );
}
