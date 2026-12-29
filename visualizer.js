// THE ANIMATION: moves value "tokens" between the panels, and draws arrows
// showing the order in which the lines of code run.
// The answer itself is calculated in program.js, not here.

const visual = (() => {
  const $ = (id) => document.getElementById(id);
  const inputs = ["mass-a", "velocity-a", "mass-b", "velocity-b"];
  const args = ["arg-1", "arg-2", "arg-3", "arg-4"];
  const params = ["param-1", "param-2", "param-3", "param-4"];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const format = (n) => String(Number(n.toPrecision(4)));
  const operand = (n) => (n < 0 ? `(${format(n)})` : format(n));
  const wait = (ms) => new Promise((done) => setTimeout(done, ms * $("speed").value));

  function renderCode(id, source) {
    const lines = source.replace(/^async /, "").split("\n")
      .filter((line) => !line.trim().startsWith("await visual."));
    $(id).replaceChildren(...lines.map((text) => {
      const line = document.createElement("span");
      line.textContent = text || " ";
      return line;
    }));
  }

  // ---- Arrows from one line of code to the next ----

  const SVG = "http://www.w3.org/2000/svg";
  const layer = document.createElementNS(SVG, "svg");
  layer.id = "arrows";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = ["step", "call", "return"].map((kind) =>
    `<marker id="head-${kind}" class="${kind}" viewBox="0 0 10 10" refX="9" refY="5"
      markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0 0 L10 5 L0 10 z"/></marker>`).join("");
  document.body.append(layer);

  let arrows = [];     // { path, from, to, kind } for every arrow drawn in this run
  let lastLines = null; // the statement that ran most recently

  function clearArrows() {
    for (const { path } of arrows) path.remove();
    arrows = [];
    lastLines = null;
  }

  // Where an arrow can attach to a line, in page coordinates.
  function anchor(line) {
    const box = line.getBoundingClientRect();
    const code = line.parentElement.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(line);
    return {
      left: code.left + scrollX - 2,
      right: Math.min(text.getBoundingClientRect().right + 6, code.right) + scrollX,
      y: box.top + box.height / 2 + scrollY,
      panelLeft: line.closest(".panel").getBoundingClientRect().left + scrollX,
    };
  }

  function route({ from, to, kind }) {
    const a = anchor(from);
    const b = anchor(to);
    if (kind === "step") { // same code box: curve through the margin
      const bend = Math.min(36, 14 + (b.y - a.y) * 0.12);
      return `M${a.left} ${a.y + 3} C${a.left - bend} ${a.y + 3} ${b.left - bend} ${b.y - 3} ${b.left} ${b.y - 3}`;
    }
    if (Math.abs(a.panelLeft - b.panelLeft) < 5) { // panels stacked: go down the edge
      const x = a.panelLeft + (kind === "call" ? 12 : 5);
      return `M${a.left} ${a.y} L${x} ${a.y} L${x} ${b.y} L${b.left} ${b.y}`;
    }
    const [x1, x2] = kind === "call" ? [a.right, b.left] : [a.left, b.right];
    const mid = (x1 + x2) / 2;
    return `M${x1} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${x2} ${b.y}`;
  }

  async function drawArrow(from, to, kind) {
    for (const { path } of arrows) path.classList.add("past");
    const path = document.createElementNS(SVG, "path");
    const arrow = { path, from, to, kind };
    path.setAttribute("class", kind);
    path.setAttribute("d", route(arrow));
    layer.append(path);
    arrows.push(arrow);
    if (!reducedMotion.matches) {
      const length = path.getTotalLength();
      await path.animate(
        [{ strokeDasharray: length, strokeDashoffset: length },
         { strokeDasharray: length, strokeDashoffset: 0 }],
        { duration: (kind === "step" ? 400 : 800) * $("speed").value },
      ).finished;
    }
    path.setAttribute("marker-end", `url(#head-${kind})`);
  }

  // Keep arrows attached when the layout moves (window resized, caption wraps).
  new ResizeObserver(() => {
    for (const arrow of arrows) arrow.path.setAttribute("d", route(arrow));
  }).observe(document.body);

  // Highlight the lines of one code box that contain any of the given strings.
  function highlight(id, ...snippets) {
    const lines = [...$(id).children];
    for (const line of lines) {
      line.classList.toggle("active", snippets.some((s) => line.textContent.includes(s)));
    }
    return lines.filter((line) => line.classList.contains("active"));
  }

  // Move execution to the statement containing these strings.
  async function runLine(id, kind, ...snippets) {
    const lines = highlight(id, ...snippets);
    lines[0].scrollIntoView({ block: "nearest" });
    if (lastLines) await drawArrow(lastLines.at(-1), lines[0], kind);
    lastLines = lines;
  }

  function focusPanel(...ids) {
    for (const panel of document.querySelectorAll(".panel")) {
      panel.classList.toggle("focus", ids.includes(panel.id));
    }
  }

  // End of a step: wait for the Next button, or pause long enough to read.
  async function pause(ms = 1500) {
    if (!$("step-mode").checked) return wait(ms);
    const next = $("next");
    next.hidden = false;
    next.focus({ preventScroll: true });
    await new Promise((done) => next.addEventListener("click", done, { once: true }));
    next.hidden = true;
  }

  // Fly a copy of a value from one element to another.
  async function fly(value, fromId, toId, color) {
    const to = $(toId);
    to.scrollIntoView({ block: "nearest" });
    if (!reducedMotion.matches) {
      const a = $(fromId).getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const token = document.createElement("div");
      token.className = `token ${color}`;
      token.textContent = format(value);
      document.body.append(token);
      const at = (r) => [r.left + r.width / 2 + scrollX - token.offsetWidth / 2,
                         r.top + r.height / 2 + scrollY - token.offsetHeight / 2];
      const [x1, y1] = at(a);
      const [x2, y2] = at(b);
      await token.animate([
        { transform: `translate(${x1}px, ${y1}px) scale(1)` },
        { transform: `translate(${(x1 + x2) / 2}px, ${(y1 + y2) / 2 - 30}px) scale(1.3)` },
        { transform: `translate(${x2}px, ${y2}px) scale(1)` },
      ], { duration: 1100 * $("speed").value, easing: "ease-in-out", fill: "both" }).finished;
      token.remove();
    }
    if (to.tagName === "DD") {
      to.textContent = format(value);
      to.classList.add("filled");
    }
  }

  async function flyAll(values, from, to) {
    await Promise.all(values.map(async (value, i) => {
      await wait(i * 350);
      await fly(value, from[i], to[i], `c${i + 1}`);
    }));
  }

  const say = (text) => { $("caption").textContent = text; };

  return {
    showCode(handler, fn) {
      renderCode("handler-code", handler.toString());
      renderCode("function-code", fn.toString());
    },

    async start() {
      $("controls").disabled = true;
      clearArrows();
      $("result").textContent = "—";
      for (const slot of document.querySelectorAll(".slots dd")) {
        slot.textContent = "";
        slot.classList.remove("filled");
      }
      highlight("function-code");
      focusPanel("handler-panel");
      say("The click fires a submit event, so the browser runs the event handler.");
      await runLine("handler-code", "step", "function handleCalculate");
      await pause();
      say("The code runs from top to bottom. This line stops the browser from reloading the page.");
      await runLine("handler-code", "step", "event.preventDefault");
      await pause(1200);
    },

    async readInputs(values) {
      focusPanel("page-panel", "handler-panel");
      say("The handler reads each input box, one line at a time, and stores the value in a variable.");
      for (const [i, value] of values.entries()) {
        const name = $(args[i]).previousElementSibling.textContent;
        await runLine("handler-code", "step", `const ${name} =`);
        await fly(value, inputs[i], args[i], `c${i + 1}`);
        await pause(300);
      }
    },

    async passArguments(values) {
      focusPanel("handler-panel", "function-panel");
      say("This line calls the function, so the handler pauses here and execution jumps to the function.");
      await runLine("handler-code", "step", "= momentumTransfer(", "    massA, velocityA");
      await pause();
      await runLine("function-code", "call", "function momentumTransfer", "mass1, velocity1, mass2");
      say("Each argument is copied into the parameter in the same position; the names don't have to match.");
      await flyAll(values, args, params);
      await pause();
    },

    async returnValue(result, [m1, v1, m2, v2]) {
      const speed = v1 - v2;
      const hit = speed > 0;
      focusPanel("function-panel");
      say(`The function's own lines run now: closingSpeed = ${format(v1)} − ${operand(v2)} = ${format(speed)}`);
      await runLine("function-code", "step", "const closingSpeed");
      await pause(2000);

      say(hit
        ? `Is ${format(speed)} <= 0? No, so the lines inside the if are skipped.`
        : `Is ${format(speed)} <= 0? Yes: sphere A never catches sphere B, so the if block runs.`);
      await runLine("function-code", "step", "if (closingSpeed");
      await pause(2000);

      if (hit) {
        const reduced = (m1 * m2) / (m1 + m2);
        say(`reducedMass = (${format(m1)} × ${format(m2)}) / (${format(m1)} + ${format(m2)}) = ${format(reduced)}`);
        await runLine("function-code", "step", "const reducedMass", "(mass1 * mass2)");
        await pause(2000);
        say(`2 × ${format(reduced)} × ${format(speed)} = ${format(result)}`);
        await runLine("function-code", "step", "return 2");
      } else {
        say("This return ends the function early. The lines below it never run.");
        await runLine("function-code", "step", "return 0");
      }
      $("returned").textContent = format(result);
      $("returned").classList.add("filled");
      await pause(2000);

      focusPanel("handler-panel", "function-panel");
      say(`return sends ${format(result)} back to the line that called the function, where it is stored in transfer.`);
      await runLine("handler-code", "return", "= momentumTransfer(", "    massA, velocityA");
      await fly(result, "returned", "received", "c5");
      // The call is over, so its parameters no longer exist.
      for (const id of params) {
        $(id).textContent = "";
        $(id).classList.remove("filled");
      }
      await pause();
    },

    async sendToPage(result) {
      focusPanel("page-panel", "handler-panel");
      highlight("function-code");
      say("The handler carries on from where it paused, and writes the result onto the page.");
      await runLine("handler-code", "step", "resultOutput.textContent", "transfer.toPrecision");
      await fly(result, "received", "result", "c5");
    },

    async finish() {
      await pause();
      focusPanel();
      highlight("handler-code");
      for (const { path } of arrows) path.classList.remove("past");
      say("Done. The arrows show the whole path the code took. Change a value and try again.");
      $("controls").disabled = false;
    },
  };
})();
