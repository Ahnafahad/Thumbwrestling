import Phaser from 'phaser';
import type { Input } from './rules/run';

/** Keyboard (arrows + WASD) and touch/mouse (hold to steer toward the pointer). */
export class InputController {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  constructor(private scene: Phaser.Scene) {
    this.keys = scene.input.keyboard!.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
  }

  read(player: { x: number; y: number }): Input {
    const k = this.keys;
    let dx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    let dy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    const p = this.scene.input.activePointer;
    if (dx === 0 && dy === 0 && p.isDown) {
      const vx = p.worldX - player.x;
      const vy = p.worldY - player.y;
      const len = Math.hypot(vx, vy);
      if (len > 8) {
        dx = vx / len;
        dy = vy / len;
      }
    }
    return { dx, dy };
  }
}
