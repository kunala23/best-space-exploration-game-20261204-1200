// Keyboard and mouse input. Keys are held state; presses are edges that
// the game loop consumes once (scan, survey, pause, mute, restart).

export function makeInput(canvas) {
  const input = {
    left: false, right: false, thrust: false, brake: false,
    pressed: new Set(), // edge-triggered keys, cleared each frame by the game
    mouseX: 0, mouseY: 0,
    clicked: null, // {x, y} in canvas pixels, consumed once
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust',
    ArrowDown: 'brake', KeyS: 'brake',
  };

  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
      return;
    }
    if (['KeyE', 'KeyF', 'KeyP', 'KeyM', 'Enter', 'Space'].includes(event.code)) {
      if (!event.repeat) input.pressed.add(event.code);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    input.left = input.right = input.thrust = input.brake = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return input;
}

// Take and clear one edge press. Returns true if that key was pressed.
export function takePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Take and clear a mouse click. Returns the point, or null.
export function takeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}
