import Phaser from 'phaser';

// Loading state: builds every texture procedurally, so the template ships with no binary assets.
// Swap these for this.load.image(...) calls when the game gets real art.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create() {
    const loading = this.add.text(400, 300, 'Loading…', { fontFamily: 'system-ui', fontSize: '24px', color: '#9aa4c7' }).setOrigin(0.5);
    const g = this.add.graphics();

    const circle = (key: string, r: number, color: number, glow: number) => {
      g.clear();
      for (let i = glow; i > 0; i--) {
        g.fillStyle(color, 0.06);
        g.fillCircle(r + glow, r + glow, r + i);
      }
      g.fillStyle(color, 1);
      g.fillCircle(r + glow, r + glow, r);
      g.fillStyle(0xffffff, 0.45);
      g.fillCircle(r + glow - r * 0.35, r + glow - r * 0.35, r * 0.35);
      g.generateTexture(key, (r + glow) * 2, (r + glow) * 2);
    };
    circle('player', 14, 0x6ee7ff, 10);
    circle('orb', 10, 0xffd166, 8);
    circle('hazard', 18, 0xff4d6d, 8);
    circle('spark', 3, 0xffffff, 2);
    g.destroy();
    loading.destroy();
    this.scene.start('play');
  }
}
