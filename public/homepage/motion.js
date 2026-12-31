// Runs in <head> so hidden-until-seen blocks never flash before they animate.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("motion");
  document.addEventListener("DOMContentLoaded", () => {
    reveal();
    turnMarks();
    turnStars();
  });

  const all = (selector) => [...document.querySelectorAll(selector)];

  function reveal() {
    // [what moves, how, seconds between neighbours, seconds before the first]
    const groups = [
      [".copy > *", "rise", 0.09, 0],
      [".fresh > *", "rise", 0.09, 0.45],
      [".facts > *", "rise", 0.08, 0],
      [".ticket", "rise", 0, 0],
      [".trio > *", "rise", 0.1, 0],
      [".calc", "rise", 0, 0],
      [".calc .bar", "fill", 0.15, 0.3],
      [".cards > *", "rise", 0.1, 0],
      [".cards .pile", "fill", 0.1, 0.35],
      [".wall > *", "rise", 0.08, 0],
      [".people > *", "rise", 0.06, 0],
      [".starpic, .pass", "", 0, 0],
    ];
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add("in");
        seen.unobserve(target);
      }
    }, { threshold: 0.12 });

    for (const [selector, how, gap, first] of groups) {
      all(selector).forEach((el, i) => {
        // Grids of three or more rows restart the stagger on each row.
        const step = selector.startsWith(".wall") ? i % 3 : i;
        el.style.setProperty("--wait", `${first + step * gap}s`);
        if (how) el.classList.add(how);
        // A clipped element reports no visible area, so watch its parent card.
        if (how === "fill") {
          new IntersectionObserver(([entry], self) => {
            if (!entry.isIntersecting) return;
            el.classList.add("in");
            self.disconnect();
          }, { threshold: 0.3 }).observe(el.parentElement);
        } else {
          seen.observe(el);
        }
      });
    }
  }

  // The two big marks behind the refund section turn as the page scrolls.
  function turnMarks() {
    const marks = all(".back .mark");
    if (!marks.length) return;
    const turn = () => {
      const { top } = marks[0].parentElement.getBoundingClientRect();
      marks.forEach((mark, i) => { mark.style.rotate = `${top * (i ? 0.08 : -0.08)}deg`; });
    };
    addEventListener("scroll", () => requestAnimationFrame(turn), { passive: true });
    turn();
  }

  // Footer stars spin when the cursor reaches them, then coast to a stop.
  function turnStars() {
    const field = document.getElementById("field");
    if (!field) return;
    const REACH = 78;    // px around the cursor that sets a star turning
    const PETAL = 45;    // a star looks the same every 45 degrees, so it rests on one
    const TOP_SPEED = 620; // degrees per second

    let stars, picked;
    const moving = new Set();
    let last = 0;

    function read() {
      moving.clear();
      stars = [...field.querySelectorAll("use")].map((el) => {
        const size = +el.getAttribute("width");
        el.removeAttribute("transform");
        return {
          el, size,
          x: +el.getAttribute("x") + size / 2,
          y: +el.getAttribute("y") + size / 2,
          angle: 0, speed: 0,
        };
      });
      picked = stars.find((s) => s.el.classList.contains("on"));
    }
    read();
    field.addEventListener("relayout", read);

    function push(star, speed) {
      if (Math.abs(speed) > Math.abs(star.speed) || speed * star.speed < 0) star.speed = speed;
      if (!moving.size) { last = performance.now(); requestAnimationFrame(frame); }
      moving.add(star);
    }

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      for (const star of moving) {
        star.speed *= Math.exp(-2.4 * dt);
        if (Math.abs(star.speed) < 60) {
          // Nearly stopped: ease onto the nearest resting position.
          const rest = Math.round(star.angle / PETAL) * PETAL;
          star.speed *= Math.exp(-8 * dt);
          star.angle += (rest - star.angle) * (1 - Math.exp(-6 * dt));
          if (Math.abs(rest - star.angle) < 0.1 && Math.abs(star.speed) < 1) {
            star.angle = star.speed = 0;
            moving.delete(star);
          }
        }
        star.angle += star.speed * dt;
        star.el.setAttribute("transform", `rotate(${star.angle.toFixed(2)} ${star.x} ${star.y})`);
      }
      if (moving.size) requestAnimationFrame(frame);
    }

    let from = null;
    const brush = (e) => {
      const box = field.getBoundingClientRect();
      const scale = field.viewBox.baseVal.width / box.width;
      const at = { x: (e.clientX - box.left) * scale, y: (e.clientY - box.top) * scale };
      const dx = from ? at.x - from.x : 1;
      const dy = from ? at.y - from.y : 0;
      from = at;
      // Right or down turns clockwise; left or up turns back.
      const way = dx + dy < 0 ? -1 : 1;
      for (const star of stars) {
        const gap = Math.max(0, Math.hypot(star.x - at.x, star.y - at.y) - star.size / 2);
        if (gap < REACH) push(star, way * TOP_SPEED * (1 - gap / REACH) * (star === picked ? 0.6 : 1));
      }
    };
    field.addEventListener("pointermove", brush);
    field.addEventListener("pointerdown", brush); // a tap on a touch screen
    field.addEventListener("pointerleave", () => { from = null; });

    // Once, on arrival: a wave of turning spreads out from the orange star.
    new IntersectionObserver(([entry], self) => {
      if (!entry.isIntersecting) return;
      self.disconnect();
      for (const star of stars) {
        const away = Math.hypot(star.x - picked.x, star.y - picked.y);
        setTimeout(() => push(star, 330), away * 1.1);
      }
    }, { threshold: 0.3 }).observe(field);
  }
})();
