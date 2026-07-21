(() => {
  const canvas = document.querySelector('#game-board');
  const scoreEl = document.querySelector('#score');
  const highScoreEl = document.querySelector('#high-score');
  const stateEl = document.querySelector('#game-state');
  const messageEl = document.querySelector('#game-message');
  const startButton = document.querySelector('#start-game');
  const pauseButton = document.querySelector('#pause-game');
  const restartButton = document.querySelector('#restart-game');
  const directionButtons = document.querySelectorAll('[data-direction]');
  if (!canvas || !scoreEl || !highScoreEl || !stateEl || !messageEl) return;

  const context = canvas.getContext('2d');
  const gridSize = 18;
  const cellSize = canvas.width / gridSize;
  const tickRate = 189;
  const maxEnemies = 4;
  const enemyCycleMs = 4000;
  const explosionMs = 650;
  const directions = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const directionList = Object.values(directions);
  let snake;
  let food;
  let enemies;
  let direction;
  let nextDirection;
  let score;
  let highScore = Number.parseInt(localStorage.getItem('jaeri-snake-high-score') || '0', 10) || 0;
  let state = 'ready';
  let timerId = null;
  let nextEnemyCycle = 0;

  const setState = (nextState) => {
    state = nextState;
    stateEl.textContent = { ready: '준비', running: '실행 중', paused: '일시정지', over: '게임 오버' }[state];
    pauseButton.disabled = state !== 'running' && state !== 'paused';
    pauseButton.textContent = state === 'paused' ? '계속하기' : '일시정지';
  };
  const setActiveGame = (name) => { if (name) document.body.dataset.activeGame = name; else delete document.body.dataset.activeGame; };

  const isOccupied = (point) => snake.some((part) => part.x === point.x && part.y === point.y) || enemies.some((enemy) => !enemy.exploding && enemy.x === point.x && enemy.y === point.y);
  const randomPoint = () => {
    let point;
    do { point = { x: Math.floor(Math.random() * gridSize), y: Math.floor(Math.random() * gridSize) }; } while (isOccupied(point));
    return point;
  };
  const findFood = () => randomPoint();
  const createEnemies = (count) => Array.from({ length: count }, () => { const point = randomPoint(); return { ...point, direction: directionList[Math.floor(Math.random() * directionList.length)], exploding: false, respawnAt: 0 }; });
  const resetBoard = () => {
    snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
    enemies = [];
    direction = directions.right;
    nextDirection = directions.right;
    score = 0;
    scoreEl.textContent = '0';
    enemies = createEnemies(1);
    food = findFood();
    nextEnemyCycle = Date.now() + enemyCycleMs;
    setState('ready');
    messageEl.textContent = '시작 버튼을 눌러 게임을 시작하세요.';
    draw();
  };

  const draw = () => {
    context.fillStyle = '#02090d';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(98, 255, 154, 0.08)';
    for (let i = 0; i <= gridSize; i += 1) {
      context.beginPath(); context.moveTo(i * cellSize, 0); context.lineTo(i * cellSize, canvas.height); context.stroke();
      context.beginPath(); context.moveTo(0, i * cellSize); context.lineTo(canvas.width, i * cellSize); context.stroke();
    }
    snake.forEach((part, index) => { context.fillStyle = index === 0 ? '#3ea6ff' : '#62ff9a'; context.fillRect(part.x * cellSize + 1, part.y * cellSize + 1, cellSize - 2, cellSize - 2); });
    context.fillStyle = '#ffdf6b';
    context.beginPath(); context.arc(food.x * cellSize + cellSize / 2, food.y * cellSize + cellSize / 2, cellSize * 0.32, 0, Math.PI * 2); context.fill();
    enemies.forEach((enemy) => {
      context.fillStyle = enemy.exploding ? '#ffdf6b' : '#ff6680';
      context.fillRect(enemy.x * cellSize + 3, enemy.y * cellSize + 3, cellSize - 6, cellSize - 6);
      if (enemy.exploding) { context.strokeStyle = '#ff6680'; context.lineWidth = 2; context.beginPath(); context.arc(enemy.x * cellSize + cellSize / 2, enemy.y * cellSize + cellSize / 2, cellSize * 0.85, 0, Math.PI * 2); context.stroke(); }
    });
  };

  const changeDirection = (name) => {
    const candidate = directions[name];
    if (candidate && !(candidate.x + direction.x === 0 && candidate.y + direction.y === 0)) nextDirection = candidate;
  };

  const respawnEnemy = (enemy) => { const point = randomPoint(); enemy.x = point.x; enemy.y = point.y; enemy.direction = directionList[Math.floor(Math.random() * directionList.length)]; enemy.exploding = false; enemy.respawnAt = 0; };
  const updateEnemies = (now) => {
    if (now >= nextEnemyCycle) { enemies.forEach((enemy) => { enemy.exploding = true; enemy.respawnAt = now + explosionMs; }); nextEnemyCycle = now + enemyCycleMs; }
    enemies.forEach((enemy) => {
      if (enemy.exploding) { if (now >= enemy.respawnAt) respawnEnemy(enemy); return; }
      if (Math.random() < 0.18) enemy.direction = directionList[Math.floor(Math.random() * directionList.length)];
      const next = { x: enemy.x + enemy.direction.x, y: enemy.y + enemy.direction.y };
      if (next.x < 0 || next.x >= gridSize || next.y < 0 || next.y >= gridSize) { enemy.direction = directionList[Math.floor(Math.random() * directionList.length)]; return; }
      enemy.x = next.x; enemy.y = next.y;
    });
  };

  const endGame = () => {
    clearInterval(timerId); timerId = null; setActiveGame(null); setState('over');
    if (score > highScore) { highScore = score; highScoreEl.textContent = String(highScore); localStorage.setItem('jaeri-snake-high-score', String(highScore)); }
    messageEl.textContent = '충돌했습니다. 재시작 버튼으로 다시 도전하세요.';
  };

  const tick = () => {
    const now = Date.now();
    updateEnemies(now);
    direction = nextDirection;
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    const hitWall = head.x < 0 || head.x >= gridSize || head.y < 0 || head.y >= gridSize;
    const hitSelf = snake.some((part) => part.x === head.x && part.y === head.y);
    const hitEnemy = enemies.some((enemy) => !enemy.exploding && enemy.x === head.x && enemy.y === head.y);
    if (hitWall || hitSelf || hitEnemy) { endGame(); return; }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) { score += 10; scoreEl.textContent = String(score); if (score % 20 === 0 && enemies.length < maxEnemies) enemies.push(createEnemies(1)[0]); food = findFood(); } else snake.pop();
    draw();
  };

  const startGame = () => { if (document.body.dataset.activeGame === 'tetris') { messageEl.textContent = '테트리스를 먼저 종료하세요.'; return; } clearInterval(timerId); if (state === 'ready' || state === 'over') resetBoard(); setActiveGame('snake'); setState('running'); messageEl.textContent = '게임 진행 중입니다.'; timerId = setInterval(tick, tickRate); };
  const togglePause = () => { if (state === 'running') { clearInterval(timerId); timerId = null; setState('paused'); messageEl.textContent = '일시정지 중입니다.'; } else if (state === 'paused') { setState('running'); messageEl.textContent = '게임 진행 중입니다.'; timerId = setInterval(tick, tickRate); } };
  document.addEventListener('keydown', (event) => { if (document.body.dataset.activeGame === 'tetris') return; const keyMap = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' }; if (keyMap[event.key]) { event.preventDefault(); changeDirection(keyMap[event.key]); } if (event.key === ' ') { event.preventDefault(); togglePause(); } });
  directionButtons.forEach((button) => button.addEventListener('click', () => changeDirection(button.dataset.direction)));
  startButton.addEventListener('click', startGame); pauseButton.addEventListener('click', togglePause); restartButton.addEventListener('click', () => { clearInterval(timerId); timerId = null; setActiveGame(null); resetBoard(); });
  highScoreEl.textContent = String(highScore);
  resetBoard();
})();
