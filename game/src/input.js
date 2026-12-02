export function createInput(canvas) {
  const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    KeyW: false,
    KeyS: false,
    KeyA: false,
    KeyD: false,
    Space: false,
    Enter: false,
    KeyR: false,
    KeyP: false,
    Escape: false,
    KeyM: false
  };

  const mouse = { x: 0, y: 0, down: false };
  const clickQueue = [];
  
  const actions = {
    confirm: false, // Enter to confirm, R to restart the race
    restart: false,
    pause: false,
    mute: false,
    left: false,
    right: false
  };

  let prevConfirm = false;
  let prevRestart = false;
  let prevPause = false;
  let prevMute = false;
  let prevLeft = false;
  let prevRight = false;

  function mapKey(code, isDown) {
    if (keys.hasOwnProperty(code)) {
      keys[code] = isDown;
    }
    if (code === 'Space') {
      keys.Space = isDown;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyP'].includes(e.code)) {
      e.preventDefault();
    }
    mapKey(e.code, true);
  });

  window.addEventListener('keyup', (e) => {
    mapKey(e.code, false);
  });

  function updateMouse(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouse.x = (e.clientX - rect.left) * scaleX;
    mouse.y = (e.clientY - rect.top) * scaleY;
  }

  canvas.addEventListener('mousemove', (e) => {
    updateMouse(e);
  });

  canvas.addEventListener('mousedown', (e) => {
    updateMouse(e);
    mouse.down = true;
    clickQueue.push({ x: mouse.x, y: mouse.y });
  });

  canvas.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  function poll() {
    const currentConfirm = keys.Enter;
    const currentRestart = keys.KeyR;
    const currentPause = keys.KeyP || keys.Escape;
    const currentMute = keys.KeyM;
    const currentLeft = keys.ArrowLeft || keys.KeyA;
    const currentRight = keys.ArrowRight || keys.KeyD;

    actions.confirm = currentConfirm && !prevConfirm;
    actions.restart = currentRestart && !prevRestart;
    actions.pause = currentPause && !prevPause;
    actions.mute = currentMute && !prevMute;
    actions.left = currentLeft && !prevLeft;
    actions.right = currentRight && !prevRight;

    prevConfirm = currentConfirm;
    prevRestart = currentRestart;
    prevPause = currentPause;
    prevMute = currentMute;
    prevLeft = currentLeft;
    prevRight = currentRight;
  }

  return {
    keys,
    mouse,
    clickQueue,
    actions,
    poll
  };
}
