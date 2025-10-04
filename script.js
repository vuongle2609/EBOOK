 const app = document.getElementById('app');
    const collapse = document.getElementById('collapse');
    const expand = document.getElementById('expand');

    collapse.addEventListener('click', ()=>{
      app.classList.add('collapsed');
    });

    expand.addEventListener('click', ()=>{
      app.classList.remove('collapsed');
    });

    // Accordion H1 -> H2
    document.querySelectorAll('.sidebar .h1').forEach(h1 => {
      h1.addEventListener('click', () => {
        const sub = h1.nextElementSibling;
        const open = sub && sub.style.display === 'block';
        if(sub) sub.style.display = open ? 'none' : 'block';
      });
    });