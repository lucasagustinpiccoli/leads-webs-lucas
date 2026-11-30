/* Titular que se despliega: versión en JavaScript puro del componente FoldText de React Bits (sin GSAP).
   Cada letra es un panel que gira desde su borde superior hasta quedar plano, con sombra de pliegue y un
   escalonado de izquierda a derecha. Al pasar el cursor cerca, las letras se pliegan un poco y vuelven.
   Para lectores de pantalla el texto animado se oculta y queda la frase fija. Con "reducir movimiento" aparece sin animar.
   Uso: var f = FoldText(elemento, { text: "..." }); f.play(); f.setText("otro texto"); */
(function () {
  "use strict";
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var out = function (x) { return 1 - Math.pow(1 - x, 3); }; // power3.out

  function FoldText(el, opciones) {
    var o = Object.assign({
      text: "", duration: 0.65, stagger: 0.045, foldAngle: 92, perspective: 700, creaseShading: 0.55,
      hoverRefold: true, refoldRadius: 140, refoldAngle: 45
    }, opciones || {});
    if (!el) return null;
    var reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var piezas = [], raf = 0, inicio = 0, jugando = false, puntero = null, relajando = false, ultimo = 0, pausa = true;

    function armar(texto) {
      stop();
      el.textContent = "";
      piezas = [];
      el.style.setProperty("--fold-perspective", Math.max(120, o.perspective) + "px");
      texto.split(/(\s+)/).forEach(function (parte) {
        if (!parte) return;
        if (/^\s+$/.test(parte)) { el.appendChild(document.createTextNode(" ")); return; }
        var palabra = document.createElement("span");
        palabra.className = "fold-text-word";
        Array.from(parte).forEach(function (c) {
          var seg = document.createElement("span"); seg.className = "fold-text-segment";
          var pz = document.createElement("span"); pz.className = "fold-text-piece"; pz.setAttribute("data-fold-text", c); pz.textContent = c;
          seg.appendChild(pz); palabra.appendChild(seg);
          piezas.push({ el: pz, seg: seg, p: reducido ? 1 : 0, r: 0, aim: 0 });
        });
        el.appendChild(palabra);
      });
      pintar();
    }

    function pintar() {
      var angulo = reducido ? 0 : o.foldAngle, crease = reducido ? 0 : o.creaseShading, refold = o.hoverRefold && !reducido ? o.refoldAngle : 0;
      piezas.forEach(function (z) {
        var tilt = z.r * refold;
        z.el.style.transform = "rotateX(" + (-1 * ((1 - z.p) * angulo + tilt)) + "deg)";
        z.el.style.opacity = String(clamp(z.p, 0, 1));
        z.el.style.setProperty("--fold-crease", String(crease * clamp(1 - z.p + tilt / 90, 0, 1)));
      });
    }

    function paso(ahora) {
      var s = (ahora - inicio) / 1000, vivo = false;
      piezas.forEach(function (z, i) {
        var t = clamp((s - i * o.stagger) / o.duration, 0, 1);
        z.p = out(t);
        if (t < 1) vivo = true;
      });
      pintar();
      if (vivo) raf = requestAnimationFrame(paso); else jugando = false;
    }

    function play() {
      stop();
      if (reducido) { piezas.forEach(function (z) { z.p = 1; }); pintar(); return; }
      jugando = true; inicio = performance.now();
      raf = requestAnimationFrame(paso);
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; jugando = false; }

    // Pliegue al pasar el cursor
    var centros = null, medida = null;
    function medir(caja) {
      centros = piezas.map(function (z) { var r = z.seg.getBoundingClientRect(); return { x: r.left - caja.left + r.width / 2, y: r.top - caja.top + r.height / 2 }; });
      medida = { w: caja.width, h: caja.height };
    }
    function apuntar() {
      var caja = el.getBoundingClientRect(), R = Math.max(1, o.refoldRadius);
      var cerca = puntero && puntero.x > caja.left - R && puntero.x < caja.right + R && puntero.y > caja.top - R && puntero.y < caja.bottom + R;
      if (cerca && (!centros || Math.abs(caja.width - medida.w) + Math.abs(caja.height - medida.h) > 1)) medir(caja);
      var cambio = false;
      piezas.forEach(function (z, i) {
        var v = 0;
        if (cerca) {
          var d = Math.hypot(caja.left + centros[i].x - puntero.x, caja.top + centros[i].y - puntero.y) / R;
          if (d < 1) v = 1 - d * d * (3 - 2 * d);
        }
        if (v !== z.aim) cambio = true;
        z.aim = v;
      });
      if (cambio && !relajando) { relajando = true; ultimo = performance.now(); requestAnimationFrame(relajar); }
    }
    function relajar(ahora) {
      var dt = Math.min(ahora - ultimo, 64) / 1000, mueve = false; ultimo = ahora;
      piezas.forEach(function (z) {
        var k = z.aim > z.r ? 14 : 6;
        z.r += (z.aim - z.r) * (1 - Math.exp(-k * dt));
        if (Math.abs(z.aim - z.r) > 0.001) mueve = true; else z.r = z.aim;
      });
      if (!jugando) pintar();
      if (mueve) requestAnimationFrame(relajar); else relajando = false;
    }
    if (o.hoverRefold && !reducido) {
      window.addEventListener("pointermove", function (e) { if (!pausa) { puntero = { x: e.clientX, y: e.clientY }; apuntar(); } }, { passive: true });
      window.addEventListener("scroll", function () { if (puntero && !pausa) apuntar(); }, { passive: true });
      document.documentElement.addEventListener("pointerleave", function () { puntero = null; apuntar(); });
    }

    armar(o.text);
    return {
      play: function () { pausa = false; play(); },
      setText: function (t, yaVisible) { var estaba = !pausa; armar(t); if (estaba || yaVisible) { piezas.forEach(function (z) { z.p = 1; }); pintar(); } }
    };
  }
  window.FoldText = FoldText;
})();
