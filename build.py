# Junta tudo em um HTML que abre com duplo clique (sem servidor).
import re
ler = lambda p: open(p, encoding='utf-8').read()
js = ''.join(ler(f'src/{p}') for p in ('domain/referralRules.js', 'domain/whatsappImport.js', 'state/store.js', 'ui/render.js', 'app.js'))
js = re.sub(r'^import .*\n', '', js, flags=re.M)
js = re.sub(r'^export ', '', js, flags=re.M)
tag = '<script type="module" src="src/app.js"></script>'
open('IndicaLaser.html', 'w', encoding='utf-8').write(ler('index.html').replace(tag, f'<script type="module">\n{js}</script>'))
