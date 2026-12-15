// Positions in canvas pixels, velocities in pixels/second. WebAssembly has
// deterministic f32 arithmetic here. Trigonometry stays on the command side.
use std::cell::RefCell;
const DT: f32 = 1. / 60.;
const LIMIT: usize = 12000;

#[repr(C)]
#[derive(Clone, Copy, Debug)]
struct Bullet {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    ink: f32,
    group: f32,
    tx: f32,
    ty: f32,
    pull: f32,
    cap: f32,
    remaining: f32,
    grazed: f32,
    age: f32,
    world: f32,
}
#[derive(Default)]
struct Stage {
    // Offset X/Y, radius, hp, capacity, open, ink. Zero capacity = empty.
    parts: [[f32; 7]; 8],
    balls: Vec<Bullet>,
    shots: Vec<[f32; 2]>,
    frame: u32,
    x: f32,
    y: f32,
    bx: f32,
    by: f32,
    hits: u32,
    guard: u32,
    graze: u32,
    score: u32,
    hp: u32,
    scroll: f32,
    scroll_speed: f32,
}
impl Stage {
    fn new() -> Self {
        Self {
            x: 240.,
            y: 451.,
            bx: 240.,
            by: 132.,
            hp: 100,
            ..Default::default()
        }
    }
    fn command(&mut self, op: i32, a: [f32; 7]) {
        let [x, y, vx, vy, ink, group, world] = a;
        match op {
            1 if self.balls.len() < LIMIT => self.balls.push(Bullet {
                x,
                y,
                vx,
                vy,
                ink,
                group,
                world,
                tx: 0.,
                ty: 0.,
                pull: 0.,
                cap: 0.,
                remaining: 0.,
                grazed: 0.,
                age: 0.,
            }),
            2 => {
                for b in &mut self.balls {
                    if b.group == x {
                        b.tx = y;
                        b.ty = vx;
                        b.pull = vy;
                        b.cap = ink;
                        b.remaining = group;
                    }
                }
            }
            3 => {
                self.bx = x;
                self.by = y;
            }
            4 => self.scroll_speed = x,
            5 => self.balls.retain(|b| b.group != x),
            6 if x < 8. => self.parts[x as usize] = [y, vx, vy, ink, ink, group, world],
            7 if x < 8. => self.parts[x as usize][5] = y,
            8 if x < 8. => {
                self.parts[x as usize][0] = y;
                self.parts[x as usize][1] = vx;
            }
            9 => self.parts = Default::default(),
            #[cfg(feature = "level")]
            10 => {
                let n = self.balls.len();
                self.balls
                    .retain(|b| (b.x - x).powi(2) + (b.y - y).powi(2) > vx * vx);
                self.score += (n - self.balls.len()) as u32 * 30;
            }
            #[cfg(feature = "level")]
            11 => self.shots.push([x, y]),
            #[cfg(feature = "level")]
            12 => {
                self.guard = self.guard.max(x as u32);
                self.score += y as u32;
            }
            _ => {}
        }
    }
    fn step(&mut self, keys: u32) {
        let dx = ((keys >> 1 & 1) as i32 - (keys & 1) as i32) as f32;
        let dy = ((keys >> 3 & 1) as i32 - (keys >> 2 & 1) as i32) as f32;
        let pace = if keys & 16 > 0 { 2. } else { 4.25 }
            * if dx * dy != 0. {
                std::f32::consts::FRAC_1_SQRT_2
            } else {
                1.
            };
        self.x = (self.x + pace * dx).clamp(7., 473.);
        self.y = (self.y + pace * dy).clamp(28., 530.);
        #[cfg(feature = "level")]
        {
            self.y = self.y.max(58.);
            self.x = self.x.clamp(12., 468.);
            self.y = self.y.min(522.);
        }
        self.scroll += self.scroll_speed * DT;
        self.guard = self.guard.saturating_sub(1);
        if keys & 32 > 0 && self.frame % 5 == 0 {
            self.shots.push([self.x, self.y - 12.]);
        }
        let modular = cfg!(feature = "level") || self.parts.iter().any(|p| p[4] > 0.);
        self.shots.retain_mut(|s| {
            s[1] -= 9.;
            if modular {
                for p in &mut self.parts {
                    if p[3] <= 0. {
                        continue;
                    }
                    if (s[0] - self.bx - p[0]).powi(2) + (s[1] - self.by - p[1]).powi(2)
                        <= p[2] * p[2]
                    {
                        if p[5] != 0. {
                            self.score += 100;
                            p[3] -= 1.;
                            if p[3] == 0. {
                                self.score += 1000;
                            }
                        }
                        return false;
                    }
                }
                return s[1] > 0.;
            }
            if (s[0] - self.bx).abs() < 26. && (s[1] - self.by).abs() < 19. {
                self.hp -= 1;
                self.score += 100;
                if self.hp == 0 {
                    self.hp = 100;
                    self.score += 5000;
                }
                return false;
            }
            s[1] > 0.
        });
        self.balls.retain_mut(|b| {
            if b.remaining > 0. {
                let x = b.tx - b.x;
                let y = b.ty - b.y;
                let d = (x * x + y * y).sqrt().max(1.);
                b.vx += b.pull * DT * x / d;
                b.vy += b.pull * DT * y / d;
                let speed = (b.vx * b.vx + b.vy * b.vy).sqrt().max(0.01);
                let scale = (b.cap / speed).min(1.);
                b.vx *= scale;
                b.vy *= scale;
                b.remaining -= 1.;
            }
            b.x += b.vx * DT;
            b.y += (b.vy + self.scroll_speed * b.world) * DT;
            b.age += 1.;
            let d = (self.x - b.x).powi(2) + (self.y - b.y).powi(2);
            if self.guard == 0 {
                if d < 25. {
                    self.hits += 1;
                    self.guard = 90;
                    return false;
                }
                if d < 196. && b.grazed == 0. {
                    self.graze += 1;
                    self.score += 25;
                    b.grazed = 1.;
                }
            }
            b.age < 1200. && b.x > -80. && b.x < 560. && b.y > -90. && b.y < 610.
        });
        self.frame += 1;
    }
    fn digest(&self) -> u32 {
        let mut hash = 2166136261u32;
        let mut push = |n: u32| hash = (hash ^ n).wrapping_mul(16777619);
        for n in [
            self.frame,
            self.score,
            self.guard,
            self.hits,
            self.graze,
            self.hp,
            self.balls.len() as u32,
            self.shots.len() as u32,
        ] {
            push(n)
        }
        for v in [
            self.x,
            self.y,
            self.bx,
            self.by,
            self.scroll,
            self.scroll_speed,
        ] {
            push(v.to_bits())
        }
        for (slot, p) in self.parts.iter().enumerate() {
            if p[4] > 0. {
                push(slot as u32);
                for &v in p {
                    push(v.to_bits());
                }
            }
        }
        for s in &self.shots {
            for v in s {
                push(v.to_bits())
            }
        }
        for b in &self.balls {
            for v in [
                b.x,
                b.y,
                b.vx,
                b.vy,
                b.ink,
                b.group,
                b.tx,
                b.ty,
                b.pull,
                b.cap,
                b.remaining,
                b.grazed,
                b.age,
                b.world,
            ] {
                push(v.to_bits())
            }
        }
        hash
    }
}
thread_local! {static SIM:RefCell<Stage>=RefCell::new(Stage::new());}
#[no_mangle]
pub extern "C" fn reset() {
    SIM.with(|s| *s.borrow_mut() = Stage::new())
}
#[no_mangle]
pub extern "C" fn step(keys: u32) {
    SIM.with(|s| s.borrow_mut().step(keys))
}
#[no_mangle]
pub extern "C" fn command(op: i32, a: f32, b: f32, c: f32, d: f32, e: f32, f: f32, g: f32) {
    SIM.with(|s| s.borrow_mut().command(op, [a, b, c, d, e, f, g]))
}
#[no_mangle]
pub extern "C" fn digest() -> u32 {
    SIM.with(|s| s.borrow().digest())
}
#[no_mangle]
pub extern "C" fn inspect(id: usize) -> f32 {
    SIM.with(|s| {
        let a = s.borrow();
        [
            a.x,
            a.y,
            a.bx,
            a.by,
            a.score as f32,
            a.hits as f32,
            a.graze as f32,
            a.guard as f32,
            a.hp as f32,
            a.balls.len() as f32,
            a.shots.len() as f32,
            a.scroll,
        ][id]
    })
}
#[no_mangle]
pub extern "C" fn part(slot: usize, field: usize) -> f32 {
    SIM.with(|s| s.borrow().parts[slot][field])
}
#[no_mangle]
pub extern "C" fn bullets() -> *const f32 {
    SIM.with(|s| s.borrow().balls.as_ptr().cast())
}
#[no_mangle]
pub extern "C" fn shots() -> *const f32 {
    SIM.with(|s| s.borrow().shots.as_ptr().cast())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn frames_and_transfer() {
        let mut s = Stage::new();
        for i in 0..2 {
            s.command(1, [50., 50., 0., 0., 0., i as f32, i as f32]);
        }
        s.command(4, [60., 0., 0., 0., 0., 0., 0.]);
        s.command(2, [0., 150., 50., 3600., 30., 1., 0.]);
        s.step(0);
        s.step(0);
        assert_eq!(s.balls[0].x, 51.);
        assert_eq!(s.balls[0].y, 50.);
        assert_eq!(s.balls[1].y, 52.);
    }
    #[test]
    fn one_graze_per_bullet() {
        let mut s = Stage::new();
        s.command(1, [250., 451., 0., 0., 0., 0., 0.]);
        s.step(0);
        s.step(0);
        assert_eq!(s.graze, 1);
        s.step(2);
        s.step(2);
        assert_eq!(s.hits, 1);
    }
}
