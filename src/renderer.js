// Lógica da interface do SecretHub AI (fases: pastas, MCP, Code, Control).
document.querySelectorAll('.item').forEach((el) => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.item').forEach((i) => i.classList.remove('on'));
    el.classList.add('on');
  });
});
