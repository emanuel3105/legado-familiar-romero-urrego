import { useEffect, useState } from 'react';
import './InstallApp.css';

export default function InstallApp() {
  const [prompt, setPrompt] = useState(window.legadoInstallPrompt || null);
  const [instructions, setInstructions] = useState(false);

  const [installed, setInstalled] = useState(
    window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true
  );

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  useEffect(() => {
    function handlePrompt(event) {
      event.preventDefault();
      setPrompt(event);
    }

    function handleInstalled() {
      setInstalled(true);
      setPrompt(null);
      setInstructions(false);
    }

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function install() {
    const availablePrompt = window.legadoInstallPrompt || prompt;
    if (availablePrompt) {
      try {
        await availablePrompt.prompt();
        const result = await availablePrompt.userChoice;

        if (result.outcome === 'accepted') {
          setInstructions(false);
        }
      } catch {
        setInstructions(true);
      } finally {
        window.legadoInstallPrompt = null;
        setPrompt(null);
      }
    } else {
      setInstructions(true);
    }
  }

  if (installed) return null;

  return (
    <>
      <button
        className="install-app-button"
        onClick={install}
      >
        Instalar app
      </button>

      {instructions && (
        <div className="install-overlay">
          <section className="install-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title">

            <img
              src={import.meta.env.BASE_URL + 'icon-192.png'}
              alt="Legado Familiar"
            />

            <h2 id="install-title">Instalar Legado Familiar</h2>

            <p>Lleva nuestra historia familiar siempre contigo.</p>

            {isIOS ? (
              <ol>
                <li>Abre esta pagina en Safari.</li>
                <li>Pulsa el boton Compartir.</li>
                <li>Selecciona Agregar a pantalla de inicio.</li>
                <li>Confirma la instalacion.</li>
              </ol>
            ) : (
              <ol>
                <li>Abre esta pagina en Chrome o Edge.</li>
                <li>Abre el menu del navegador.</li>
                <li>Busca Instalar aplicacion o Agregar a pantalla de inicio.</li>
                <li>Confirma si aparece la opcion.</li>
              </ol>
            )}

            <button onClick={() => setInstructions(false)}>
              Entendido
            </button>

          </section>
        </div>
      )}
    </>
  );
}

