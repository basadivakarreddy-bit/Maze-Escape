export type Cell = { x: number; z: number; walls: [boolean, boolean, boolean, boolean]; visited: boolean };
// Wall order: north, east, south, west.
export class Maze {
  readonly size: number;
  readonly cells: Cell[][];
  constructor(size = 15) {
    this.size = size % 2 === 0 ? size + 1 : size;
    this.cells = Array.from({ length: this.size }, (_, x) =>
      Array.from({ length: this.size }, (_, z) => ({
        x, z, walls: [true, true, true, true] as [boolean, boolean, boolean, boolean], visited: false
      }))
    );
    this.generate();
  }
  private generate() {
    const stack: Cell[] = [this.cells[0][0]];
    stack[0].visited = true;
    const dirs = [
      { dx: 0, dz: -1, wall: 0, opposite: 2 },
      { dx: 1, dz: 0, wall: 1, opposite: 3 },
      { dx: 0, dz: 1, wall: 2, opposite: 0 },
      { dx: -1, dz: 0, wall: 3, opposite: 1 }
    ];
    while (stack.length) {
      const current = stack[stack.length - 1];
      const options = dirs.map(d => ({ d, x: current.x + d.dx, z: current.z + d.dz }))
        .filter(n => n.x >= 0 && n.z >= 0 && n.x < this.size && n.z < this.size && !this.cells[n.x][n.z].visited);
      if (!options.length) { stack.pop(); continue; }
      const next = options[Math.floor(Math.random() * options.length)];
      current.walls[next.d.wall] = false;
      const neighbor = this.cells[next.x][next.z];
      neighbor.walls[next.d.opposite] = false;
      neighbor.visited = true;
      stack.push(neighbor);
    }
  }
  hasWall(x: number, z: number, direction: number): boolean {
    if (x < 0 || z < 0 || x >= this.size || z >= this.size) return true;
    return this.cells[x][z].walls[direction];
  }
}
