console.log("script.js loaded");

const API_URL = 'api/tasks.php';
const tbody = document.getElementById('aufgaben-liste');
const meldung = document.getElementById('meldung');
const sucheInput = document.getElementById('suche');
const formular = document.getElementById('aufgabe-formular');
const speichernButton = formular.querySelector('button[type="submit"]');
const abbrechenButton = document.getElementById('abbrechen');
const filterButtons = document.querySelectorAll('.filter-btn');
let aktuellerFilter = 'alle';
let suchbegriff = '';
let bearbeiteId = null;      


// Hilfsfunktion für alle API-Anfragen 

async function apiAnfrage(url, methode, daten) {
    const optionen = { method: methode };

    if (daten) {
        optionen.headers = { 'Content-Type': 'application/json' };
        optionen.body = JSON.stringify(daten);
    }

    const response = await fetch(url, optionen);
    const antwort = await response.json();

    if (!response.ok) {
        throw new Error(antwort.fehler ?? 'HTTP-Fehler ' + response.status);
    }
    return antwort;
}


// 3.3: Aufgaben laden (GET)

async function aufgabenLaden() {
    try {
        const aufgaben = await apiAnfrage(API_URL, 'GET');
        meldung.textContent = '';
        aufgabenAnzeigen(aufgaben);
    } catch (fehler) {
        console.error(fehler);
        meldung.textContent = 'Aufgaben konnten nicht geladen werden.';
    }
}


// Tabelle aufbauen 

function zelleErstellen(text, klasse) {
    const td = document.createElement('td');
    td.textContent = text ?? '';
    if (klasse) {
        td.className = klasse;
    }
    return td;
}

function buttonErstellen(text, klasse) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn ' + klasse;
    button.textContent = text;
    return button;
}

function zeileErstellen(task) {
    const tr = document.createElement('tr');
    tr.className = 'aufgabe';
    tr.dataset.status = task.status;
    tr.dataset.id = task.id;

    tr.append(zelleErstellen(task.id));
    tr.append(zelleErstellen(task.title, 'titel'));

    const tdBeschreibung = document.createElement('td');
    const span = document.createElement('span');
    span.className = 'beschreibung';
    span.textContent = task.description ?? '';
    tdBeschreibung.append(span);
    tr.append(tdBeschreibung);

    tr.append(zelleErstellen(task.status, 'status-' + task.status));
    tr.append(zelleErstellen(task.created_at));

    const tdAktionen = document.createElement('td');
    tdAktionen.className = 'aktionen';
    tdAktionen.append(
        buttonErstellen(task.status === 'offen' ? 'Erledigt' : 'Wieder öffnen', 'btn-status'),
        buttonErstellen('Beschreibung', 'btn-beschreibung'),
        buttonErstellen('Markieren', 'btn-markieren'),
        buttonErstellen('Bearbeiten', 'btn-bearbeiten'),
        buttonErstellen('Löschen', 'btn-loeschen')
    );
    tr.append(tdAktionen);

    return tr;
}

function aufgabenAnzeigen(aufgaben) {
    tbody.replaceChildren(...aufgaben.map(zeileErstellen));
    filterAnwenden();
    statistikAktualisieren();
}


//Bearbeiten-Modus (Formular wiederverwenden)

function bearbeitenStarten(zeile) {
    bearbeiteId = zeile.dataset.id;
    formular.elements['title'].value = zeile.querySelector('.titel').textContent;
    formular.elements['description'].value = zeile.querySelector('.beschreibung').textContent;
    speichernButton.textContent = 'Änderungen speichern';
    abbrechenButton.hidden = false;
    formular.scrollIntoView({ behavior: 'smooth' });
    formular.elements['title'].focus();
}

function bearbeitenBeenden() {
    bearbeiteId = null;
    formular.reset();
    speichernButton.textContent = 'Aufgabe hinzufügen';
    abbrechenButton.hidden = true;
}

abbrechenButton.addEventListener('click', bearbeitenBeenden);


// 3.4 + 3.5A: Formular (POST oder PUT)

formular.addEventListener('submit', async function (event) {
    event.preventDefault();

    const formData = new FormData(formular);
    const daten = {
        title: formData.get('title'),
        description: formData.get('description')
    };

    try {
        if (bearbeiteId === null) {
            await apiAnfrage(API_URL, 'POST', daten);
        } else {
            await apiAnfrage(API_URL + '?id=' + bearbeiteId, 'PUT', daten);
        }

        meldung.textContent = '';
        bearbeitenBeenden();
        await aufgabenLaden();
    } catch (fehler) {
        console.error(fehler);
        meldung.textContent = fehler.message;
    }
});












// Klicks in der Tabelle (Event Delegation)

tbody.addEventListener('click', async function (event) {
    const button = event.target.closest('button');
    if (!button) {
        return;
    }
    const zeile = button.closest('tr');
    const id = zeile.dataset.id;

    try {
        if (button.classList.contains('btn-beschreibung')) {
            zeile.querySelector('.beschreibung').classList.toggle('versteckt');

        } else if (button.classList.contains('btn-markieren')) {
            zeile.classList.toggle('markiert');

        } else if (button.classList.contains('btn-status')) {
         
            const neuerStatus = zeile.dataset.status === 'offen' ? 'erledigt' : 'offen';
            await apiAnfrage(API_URL + '?id=' + id, 'PUT', { status: neuerStatus });
            await aufgabenLaden();

        } else if (button.classList.contains('btn-bearbeiten')) {
            bearbeitenStarten(zeile);

        } else if (button.classList.contains('btn-loeschen')) {
         
            if (!confirm('Aufgabe wirklich löschen?')) {
                return;
            }
            await apiAnfrage(API_URL + '?id=' + id, 'DELETE');
            if (bearbeiteId === id) {
                bearbeitenBeenden();
            }
            await aufgabenLaden();
        }
    } catch (fehler) {
        console.error(fehler);
        meldung.textContent = fehler.message;
    }
});










// Filter und Suche 

function filterAnwenden() {
    const zeilen = document.querySelectorAll('#aufgaben-liste tr');

    zeilen.forEach(function (zeile) {
        const status = zeile.dataset.status;
        const titel = zeile.querySelector('.titel').textContent.toLowerCase();
        const passtStatus = (aktuellerFilter === 'alle') || (aktuellerFilter === status);
        const passtSuche = titel.includes(suchbegriff.toLowerCase());
        zeile.style.display = (passtStatus && passtSuche) ? '' : 'none';
    });
}

sucheInput.addEventListener('input', function () {
    suchbegriff = sucheInput.value;
    filterAnwenden();
});

filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
        aktuellerFilter = button.dataset.filter;
        filterAnwenden();
    });
});


// Statistik 

function statistikAktualisieren() {
    const alleZeilen = Array.from(document.querySelectorAll('#aufgaben-liste tr'));

    const offene = alleZeilen.filter(function (zeile) {
        return zeile.dataset.status === 'offen';
    });
    const erledigte = alleZeilen.filter(function (zeile) {
        return zeile.dataset.status === 'erledigt';
    });

    document.getElementById('stat-alle').textContent = alleZeilen.length;
    document.getElementById('stat-offen').textContent = offene.length;
    document.getElementById('stat-erledigt').textContent = erledigte.length;
}



aufgabenLaden();