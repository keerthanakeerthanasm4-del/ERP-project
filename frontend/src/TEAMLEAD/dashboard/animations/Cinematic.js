import { gsap } from "gsap";

function observeTaskHero(root, onActive, onReveal) {
  let revealed = false;
  if (typeof IntersectionObserver === "undefined") {
    onActive(true);
    onReveal();
    return () => onActive(false);
  }
  const observer = new IntersectionObserver(([entry]) => {
    const active = Boolean(entry?.isIntersecting);
    onActive(active);
    if (active && !revealed) {
      revealed = true;
      onReveal();
    }
  }, { threshold: 0.15 });
  observer.observe(root);
  return () => {
    observer.disconnect();
    onActive(false);
  };
}
// All timelines belong to this artwork and are removed when Tasks closes.
export function mountTaskCinematic(root, renderFace) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let stop = () => {};

  function start() {
    stop();
    root.dataset.motionActive = "false";
    if (preference.matches) {
      renderFace({ gaze: 0, blink: 0 }, true);
      stop = () => {};
      return;
    }

    const state = { gaze: 0, blink: 0 };
    const update = () => renderFace(state);
    let gaze, blink, reveal, unobserve, revealed = false;
    const context = gsap.context(() => {
      gaze = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1, onUpdate: update })
        .to(state, { gaze: 1, duration: 2.5, delay: 1, ease: "sine.inOut" })
        .to(state, { gaze: 0, duration: 2.6, ease: "sine.inOut" }, "+=1.1");
      blink = gsap.timeline({ paused: true, repeat: -1, repeatDelay: .6, onUpdate: update });
      for (const at of [.5, 2.1, 4]) {
        blink.to(state, { blink: 1, duration: .11, ease: "sine.in" }, at)
          .to(state, { blink: 0, duration: .17, ease: "sine.out", onComplete: () => renderFace(state, true) });
      }
      reveal = gsap.fromTo(root.querySelectorAll(".task-cinematic-layer"),
        { opacity: .82, y: 3 },
        { opacity: 1, y: 0, duration: .9, stagger: .035, ease: "sine.out", paused: true, clearProps: "opacity,transform" });
    }, root);
    const visibility = () => {
      const active = root.dataset.motionActive === "true" && !document.hidden;
      gaze.paused(!active);
      blink.paused(!active);
      if (active) update();
    };
    unobserve = observeTaskHero(root, active => {
      root.dataset.motionActive = String(active);
      visibility();
    }, () => {
      if (!revealed) { revealed = true; reveal.play(); }
    });
    document.addEventListener("visibilitychange", visibility);
    stop = () => {
      document.removeEventListener("visibilitychange", visibility);
      unobserve();
      context.revert();
      root.dataset.motionActive = "false";
      renderFace({ gaze: 0, blink: 0 }, true);
    };
  }

  start();
  preference.addEventListener("change", start);
  return () => { preference.removeEventListener("change", start); stop(); delete root.dataset.motionActive; };
}


