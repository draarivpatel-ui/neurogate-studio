export const ACTION_CONFIRMATION_MS = 1800;

export function createActionConfirmation(button, options = {}) {
  const duration = options.duration ?? ACTION_CONFIRMATION_MS;
  const setTimer = options.setTimer || ((callback, ms) => setTimeout(callback, ms));
  const clearTimer = options.clearTimer || ((timer) => clearTimeout(timer));
  const idleLabel = button.textContent;
  let timer = null;

  function confirmAction(label) {
    if (timer !== null) clearTimer(timer);
    button.classList.add('action-confirmed');
    button.textContent = label;
    timer = setTimer(() => {
      button.classList.remove('action-confirmed');
      button.textContent = idleLabel;
      timer = null;
    }, duration);
  }

  confirmAction.reset = () => {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
    button.classList.remove('action-confirmed');
    button.textContent = idleLabel;
  };

  return confirmAction;
}
