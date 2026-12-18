import Phaser from 'phaser';
import { ARENA, createRun, snapshot, startRun, stepRun, type RunState } from '../rules/run';
import { InputController } from '../input';
import { isMuted, setMuted, sfx, unlockAudio } from '../audio';
import { exposeTestHooks, testParam } from '../testHooks';

// One scene renders all three phases (title, playing, over). The rules decide the phase;
// this scene only draws state and forwards input.
export default class PlayScene extends Phaser.Scene {
  private run!: RunState;
  private input2!: InputController;
  private player!: Phaser.GameObjects.Image;
  private orbs: Phaser.GameObjects.Image[] = [];
  private hazards: Phaser.GameObjects.Image[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private sub!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;

  constructor() {
    super('play');
  }

  create() {
    const best = Number(localStorage.getItem('best') ?? 0);
    this.run = createRun(testParam('seed') ?? (Date.now() & 0xffff), testParam('lives') ?? 3, best);
    this.input2 = new InputController(this);

    this.drawBackground();
    this.player = this.add.image(0, 0, 'player').setDepth(3);
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 220 },
      lifespan: 450,
      scale: { start: 1.4, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.sparks.setDepth(4);

    const font = { fontFamily: 'system-ui, sans-serif' };
    this.hud = this.add.text(16, 12, '', { ...font, fontSize: '20px', color: '#e8ecff' }).setDepth(10);
    this.banner = this.add.text(ARENA.width / 2, 250, '', { ...font, fontSize: '56px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(10);
    this.sub = this.add.text(ARENA.width / 2, 320, '', { ...font, fontSize: '20px', color: '#b8c0e0', align: 'center' }).setOrigin(0.5).setDepth(10);
    this.muteText = this.add
      .text(ARENA.width - 16, 12, '', { ...font, fontSize: '18px', color: '#b8c0e0' })
      .setOrigin(1, 0)
      .setDepth(10)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.toggleMute();
      });

    const startOrRestart = () => {
      unlockAudio();
      if (this.run.phase !== 'playing') this.begin();
    };
    this.input.keyboard!.on('keydown-SPACE', startOrRestart);
    this.input.keyboard!.on('keydown-ENTER', startOrRestart);
    this.input.keyboard!.on('keydown-M', () => this.toggleMute());
    this.input.on('pointerdown', startOrRestart);

    exposeTestHooks({ getState: () => snapshot(this.run) });
    this.render();
  }

  private drawBackground() {
    const g = this.add.graphics().setDepth(0);
    g.fillGradientStyle(0x111527, 0x111527, 0x1d1d38, 0x1d1d38, 1);
    g.fillRect(0, 0, ARENA.width, ARENA.height);
    g.lineStyle(1, 0xffffff, 0.04);
    for (let x = 0; x <= ARENA.width; x += 40) g.lineBetween(x, 0, x, ARENA.height);
    for (let y = 0; y <= ARENA.height; y += 40) g.lineBetween(0, y, ARENA.width, y);
  }

  private begin() {
    this.run = startRun(this.run);
    this.handleEvents();
  }

  private toggleMute() {
    setMuted(!isMuted());
    this.render();
  }

  update(_time: number, delta: number) {
    stepRun(this.run, this.input2.read(this.run.player), delta / 1000);
    this.handleEvents();
    this.render();
  }

  private handleEvents() {
    for (const e of this.run.events) {
      if (e.type === 'collect') {
        this.sparks.explode(14, e.x, e.y);
        sfx.collect();
        this.tweens.add({ targets: this.player, scale: { from: 1.35, to: 1 }, duration: 160, ease: 'Back.Out' });
      } else if (e.type === 'hit') {
        this.cameras.main.shake(180, 0.012);
        this.cameras.main.flash(120, 255, 60, 90);
        sfx.hit();
      } else if (e.type === 'gameover') {
        localStorage.setItem('best', String(this.run.best));
        sfx.gameover();
      } else if (e.type === 'start') {
        sfx.start();
      }
    }
  }

  private syncPool(pool: Phaser.GameObjects.Image[], items: { x: number; y: number }[], key: string) {
    while (pool.length < items.length) pool.push(this.add.image(0, 0, key).setDepth(2));
    pool.forEach((img, i) => {
      const it = items[i];
      img.setVisible(Boolean(it));
      if (it) img.setPosition(it.x, it.y);
    });
  }

  private render() {
    const s = this.run;
    this.player.setPosition(s.player.x, s.player.y);
    this.player.setAlpha(s.invulnerable > 0 ? 0.45 + 0.35 * Math.sin(s.time * 30) : 1);
    this.syncPool(this.orbs, s.orbs, 'orb');
    this.syncPool(this.hazards, s.hazards, 'hazard');
    this.orbs.forEach((o, i) => o.setScale(1 + 0.12 * Math.sin(s.time * 6 + i)));

    this.hud.setText(s.phase === 'title' ? `Best ${s.best}` : `Score ${s.score}   Lives ${'●'.repeat(Math.max(0, s.lives))}   Best ${s.best}`);
    this.muteText.setText(isMuted() ? '🔇 M' : '🔊 M');
    const touch = this.sys.game.device.input.touch;
    if (s.phase === 'title') {
      this.banner.setText('ORB DRIFT');
      this.sub.setText(`Collect the gold orbs. Dodge the red ones.\n${touch ? 'Tap to start · hold to steer' : 'Press SPACE to start · arrows / WASD to move'}`);
    } else if (s.phase === 'over') {
      this.banner.setText('GAME OVER');
      this.sub.setText(`Score ${s.score}\n${touch ? 'Tap to play again' : 'Press SPACE to play again'}`);
    } else {
      this.banner.setText('');
      this.sub.setText('');
    }
  }
}
