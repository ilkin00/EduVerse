"""Desteklenen diller ve başlangıç şablonları. Yeni dil eklemek için: sandbox/runner.py içindeki LANGS'a ekle + buraya ekle."""
LANGUAGES = {
    'python': dict(id='python', name='Python 3', extension='py', monaco='python',
                   template='# Girdiyi input() ile oku, sonucu print() ile yazdır\n\n'),
    'javascript': dict(id='javascript', name='JavaScript (Node.js)', extension='js', monaco='javascript',
                       template="// Girdiyi okumak için:\nconst lines = require('fs').readFileSync(0, 'utf8').split('\\n');\n\n// Sonucu console.log() ile yazdır\n"),
}
