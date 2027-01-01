/**
 * auth.js — بوابة الدخول بكلمة السر + بصمة الهاتف (WebAuthn)، القفل التلقائي، ودرع الخصوصية
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS, DEFAULT_PASSWORD_HASH } = Manasat.Config;

  let unlocked = false;
  let inactivityTimer = null;
  let sessionPassphrase = '';
  let onUnlockCallback = null;

  function getStoredHash() {
    return global.localStorage.getItem(STORAGE_KEYS.AUTH_HASH) || DEFAULT_PASSWORD_HASH || '';
  }

  function getStoredSalt() {
    return global.localStorage.getItem(STORAGE_KEYS.AUTH_SALT) || '';
  }

  function isLockEnabled() {
    return global.localStorage.getItem(STORAGE_KEYS.AUTH_ENABLED) !== 'false';
  }

  function hasConfiguredPassword() {
    return Boolean(getStoredHash());
  }

  async function computeSaltedHash(password, salt) {
    return Manasat.Crypto.sha256(salt ? `${salt}::${password}` : password);
  }

  async function setPassword(newPassword) {
    const trimmed = String(newPassword || '');
    if (trimmed.length < 4) {
      throw new Error('يفضل أن تتكون كلمة السر من 4 أحرف أو أرقام على الأقل.');
    }
    const salt = Manasat.Crypto.generateSalt(16);
    const hash = await computeSaltedHash(trimmed, salt);
    global.localStorage.setItem(STORAGE_KEYS.AUTH_SALT, salt);
    global.localStorage.setItem(STORAGE_KEYS.AUTH_HASH, hash);
    global.localStorage.setItem(STORAGE_KEYS.AUTH_ENABLED, 'true');
    sessionPassphrase = trimmed;
    return true;
  }

  async function verifyPassword(inputPassword) {
    const storedHash = getStoredHash();
    const salt = getStoredSalt();
    if (!storedHash) return true;

    const candidateHash = await computeSaltedHash(inputPassword, salt);
    if (candidateHash === storedHash) {
      sessionPassphrase = inputPassword;
      return true;
    }

    if (DEFAULT_PASSWORD_HASH && !salt) {
      const plainHash = await Manasat.Crypto.sha256(inputPassword);
      if (plainHash === DEFAULT_PASSWORD_HASH) {
        sessionPassphrase = inputPassword;
        return true;
      }
    }
    return false;
  }

  /* ========================================================================
     بصمة الهاتف — WebAuthn Platform Authenticator (Fingerprint / Biometrics)
     ======================================================================== */
  function bufToBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBuf(b64url) {
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function randomChallenge(len = 32) {
    const arr = new Uint8Array(len);
    global.crypto.getRandomValues(arr);
    return arr;
  }

  async function checkBiometricSupport() {
    if (!global.isSecureContext) {
      return {
        supported: false,
        reason: 'بصمة الهاتف (WebAuthn) تتطلب فتح المنصة عبر رابط HTTPS (مثل GitHub Pages) أو localhost؛ وتعمل كلمة السر دائماً على جميع الأوضاع.',
      };
    }
    if (!global.PublicKeyCredential || !navigator.credentials) {
      return {
        supported: false,
        reason: 'المتصفح الحالي أو عارض WebView لا يدعم واجهة البصمة WebAuthn. افتح المنصة من Chrome لتفعيل البصمة.',
      };
    }
    try {
      const available = await global.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!available) {
        return {
          supported: false,
          reason: 'لم يتم العثور على مستشعر بصمة أو قفل حيوي مُفعّل على هذا الجهاز.',
        };
      }
      return { supported: true, reason: 'متاح ومستعد للتفعيل عبر بصمة الجهاز.' };
    } catch (_) {
      return {
        supported: false,
        reason: 'تعذّر فحص مستشعر البصمة في بيئة التشغيل الحالية.',
      };
    }
  }

  function isBiometricEnabled() {
    return (
      global.localStorage.getItem(STORAGE_KEYS.BIOMETRIC_ENABLED) === 'true' &&
      Boolean(global.localStorage.getItem(STORAGE_KEYS.BIOMETRIC_CRED))
    );
  }

  async function registerBiometric() {
    const check = await checkBiometricSupport();
    if (!check.supported) {
      throw new Error(check.reason);
    }

    const rpId = global.location.hostname || 'localhost';
    const userId = randomChallenge(16);

    const publicKey = {
      challenge: randomChallenge(32),
      rp: {
        name: Manasat.Config.APP_NAME,
        id: rpId,
      },
      user: {
        id: userId,
        name: 'manasat-local-user',
        displayName: 'صاحب منصة الذنوب',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    };

    try {
      const cred = await navigator.credentials.create({ publicKey });
      if (!cred || !cred.rawId) {
        throw new Error('لم يكتمل تسجيل البصمة.');
      }
      global.localStorage.setItem(STORAGE_KEYS.BIOMETRIC_CRED, bufToBase64Url(cred.rawId));
      global.localStorage.setItem(STORAGE_KEYS.BIOMETRIC_ENABLED, 'true');
      return true;
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        throw new Error('تم إلغاء التحقق بالبصمة أو انتهت المهلة.');
      }
      throw new Error(err?.message || 'تعذّر تفعيل البصمة على هذا المتصفح.');
    }
  }

  async function authenticateBiometric() {
    const credIdB64 = global.localStorage.getItem(STORAGE_KEYS.BIOMETRIC_CRED);
    if (!credIdB64) {
      throw new Error('البصمة غير مسجّلة بعد — فعّلها أولاً من الإعدادات.');
    }
    const check = await checkBiometricSupport();
    if (!check.supported) {
      throw new Error(check.reason);
    }

    const publicKey = {
      challenge: randomChallenge(32),
      rpId: global.location.hostname || 'localhost',
      allowCredentials: [
        {
          id: base64UrlToBuf(credIdB64),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    };

    try {
      const assertion = await navigator.credentials.get({ publicKey });
      if (!assertion) throw new Error('فشل التحقق بالبصمة.');
      unlocked = true;
      hideLockScreen();
      if (onUnlockCallback) onUnlockCallback();
      return true;
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        throw new Error('تم إلغاء بصمة الإصبع — يمكنك الدخول بكلمة السر.');
      }
      throw new Error('تعذّر التحقق بالبصمة؛ استخدم كلمة السر للدخول.');
    }
  }

  function disableBiometric() {
    global.localStorage.removeItem(STORAGE_KEYS.BIOMETRIC_CRED);
    global.localStorage.setItem(STORAGE_KEYS.BIOMETRIC_ENABLED, 'false');
  }

  function disableLock() {
    global.localStorage.setItem(STORAGE_KEYS.AUTH_ENABLED, 'false');
    unlocked = true;
    hideLockScreen();
  }

  function enableLock() {
    global.localStorage.setItem(STORAGE_KEYS.AUTH_ENABLED, 'true');
  }

  function getSessionPassphrase() {
    return sessionPassphrase;
  }

  /* ---- Lock Screen UI ---- */
  async function updateLockBiometricButton(mode) {
    const bioBtn = document.getElementById('lock-biometric-btn');
    if (!bioBtn) return;
    if (mode !== 'unlock' || !isBiometricEnabled()) {
      bioBtn.classList.add('hidden');
      return;
    }
    const support = await checkBiometricSupport();
    bioBtn.classList.toggle('hidden', !support.supported);
  }

  function showLockScreen(mode = 'unlock') {
    unlocked = false;
    clearTimeout(inactivityTimer);

    const screen = document.getElementById('lock-screen');
    const shell = document.getElementById('app-shell');
    const titleEl = document.getElementById('lock-title');
    const subtitleEl = document.getElementById('lock-subtitle');
    const confirmWrap = document.getElementById('lock-confirm-wrap');
    const submitBtn = document.getElementById('lock-submit-btn');
    const bypassBtn = document.getElementById('lock-bypass-btn');
    const errEl = document.getElementById('lock-error');
    const passInput = document.getElementById('lock-password-input');
    const confirmInput = document.getElementById('lock-confirm-input');

    if (errEl) errEl.textContent = '';
    if (passInput) passInput.value = '';
    if (confirmInput) confirmInput.value = '';

    if (mode === 'setup') {
      if (titleEl) titleEl.textContent = 'تأمين مساحتك الخاصة';
      if (subtitleEl) {
        subtitleEl.textContent = 'أنشئ كلمة سر خاصة بك لحماية سجل محاسبتك محلياً على هذا الجهاز.';
      }
      if (confirmWrap) confirmWrap.classList.remove('hidden');
      if (submitBtn) submitBtn.textContent = 'حفظ كلمة السر والدخول';
      if (bypassBtn) bypassBtn.classList.remove('hidden');
      document.getElementById('lock-forgot-btn')?.classList.add('hidden');
    } else {
      if (titleEl) titleEl.textContent = 'منصة الذنوب — مساحة محمية';
      if (subtitleEl) subtitleEl.textContent = 'أدخل كلمة السر أو استخدم بصمة الهاتف لفتح سجل المحاسبة.';
      if (confirmWrap) confirmWrap.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = 'فتح المنصة';
      if (bypassBtn) bypassBtn.classList.add('hidden');
      document.getElementById('lock-forgot-btn')?.classList.remove('hidden');
    }

    if (screen) {
      screen.dataset.mode = mode;
      screen.classList.remove('hidden');
    }
    if (shell) shell.classList.add('hidden');
    updateLockBiometricButton(mode);
    setTimeout(() => passInput && passInput.focus(), 60);
  }

  function hideLockScreen() {
    const screen = document.getElementById('lock-screen');
    const shell = document.getElementById('app-shell');
    if (screen) screen.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
    resetInactivityTimer();
  }

  function lockNow() {
    if (!hasConfiguredPassword()) {
      showLockScreen('setup');
      return;
    }
    enableLock();
    showLockScreen('unlock');
  }

  function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    if (!unlocked || !isLockEnabled() || !hasConfiguredPassword()) return;

    const settings = Manasat.Storage.getSettings();
    const mins = Number(settings.autoLockMinutes || 0);
    if (mins <= 0) return;

    inactivityTimer = setTimeout(() => {
      lockNow();
      if (Manasat.UI) {
        Manasat.UI.toast('تم قفل المنصة تلقائياً حفاظاً على خصوصيتك.', 'info');
      }
    }, mins * 60 * 1000);
  }

  function bindEvents() {
    const form = document.getElementById('lock-form');
    const passInput = document.getElementById('lock-password-input');
    const confirmInput = document.getElementById('lock-confirm-input');
    const errEl = document.getElementById('lock-error');
    const lockCard = document.querySelector('.lock-card');
    const bypassBtn = document.getElementById('lock-bypass-btn');
    const bioBtn = document.getElementById('lock-biometric-btn');

    if (form) {
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const screen = document.getElementById('lock-screen');
        const mode = screen ? screen.dataset.mode : 'unlock';
        const pass = passInput ? passInput.value : '';
        if (errEl) errEl.textContent = '';

        try {
          if (mode === 'setup') {
            const conf = confirmInput ? confirmInput.value : '';
            if (pass.length < 4) throw new Error('الرجاء إدخال 4 أحرف أو أرقام على الأقل.');
            if (pass !== conf) throw new Error('كلمتا السر غير متطابقتين.');
            await setPassword(pass);
            unlocked = true;
            hideLockScreen();
            if (onUnlockCallback) onUnlockCallback();
          } else {
            const ok = await verifyPassword(pass);
            if (!ok) throw new Error('كلمة السر غير صحيحة، حاول بهدوء مجدداً.');
            unlocked = true;
            hideLockScreen();
            if (onUnlockCallback) onUnlockCallback();
          }
        } catch (err) {
          if (errEl) errEl.textContent = err.message;
          if (lockCard) {
            lockCard.classList.remove('anim-shake');
            void lockCard.offsetWidth;
            lockCard.classList.add('anim-shake');
          }
        }
      });
    }

    if (bioBtn) {
      bioBtn.addEventListener('click', async () => {
        if (errEl) errEl.textContent = '';
        try {
          await authenticateBiometric();
        } catch (err) {
          if (errEl) errEl.textContent = err.message;
        }
      });
    }


    const forgotBtn = document.getElementById('lock-forgot-btn');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', async () => {
        const phrase = await Manasat.UI.showModal({
          title: 'إعادة ضبط الطوارئ — نسيت كلمة السر',
          message:
            'لأن كلمة السر مشفّرة محلياً بـ SHA-256 لا يمكن استرجاعها. يمكنك إعادة ضبط المنصة ومسح القفل والبيانات المحلية للبدء من جديد (أو استعادة نسخة احتياطية لاحقاً). اكتب «إعادة ضبط» للتأكيد:',
          confirmText: 'مسح وإعادة الضبط',
          cancelText: 'تراجع',
          danger: true,
          inputPlaceholder: 'اكتب: إعادة ضبط',
        });
        if (phrase === 'إعادة ضبط') {
          await Manasat.Storage.wipeAllData(true);
          global.ManasatCore?.resetImportedRegistry?.();
          Manasat.UI.toast('تمت إعادة ضبط المنصة بنجاح — أنشئ كلمة سر جديدة الآن.', 'info', 3600);
          showLockScreen('setup');
        } else if (phrase !== null) {
          Manasat.UI.toast('لم تتطابق عبارة التأكيد؛ لم يُمسح شيء.', 'warning');
        }
      });
    }

    if (bypassBtn) {
      bypassBtn.addEventListener('click', () => {
        disableLock();
        if (onUnlockCallback) onUnlockCallback();
      });
    }

    ['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach((evt) => {
      document.addEventListener(evt, resetInactivityTimer, { passive: true });
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.altKey && (ev.key === 'l' || ev.key === 'L' || ev.key === 'م')) {
        ev.preventDefault();
        lockNow();
      }
    });
  }

  function init(onUnlock) {
    onUnlockCallback = onUnlock;
    bindEvents();

    if (!isLockEnabled()) {
      unlocked = true;
      hideLockScreen();
      if (onUnlockCallback) onUnlockCallback();
      return;
    }

    if (!hasConfiguredPassword()) {
      showLockScreen('setup');
    } else {
      showLockScreen('unlock');
    }
  }

  Manasat.Auth = {
    init,
    lockNow,
    setPassword,
    verifyPassword,
    disableLock,
    enableLock,
    isLockEnabled,
    hasConfiguredPassword,
    checkBiometricSupport,
    isBiometricEnabled,
    registerBiometric,
    authenticateBiometric,
    disableBiometric,
    getSessionPassphrase,
    resetInactivityTimer,
  };
})(window);
