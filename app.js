
$(document).ready(function () {

    // =====================================
    // GRUNDEINSTELLUNGEN
    // =====================================

    const LAT = 47.3769;
    const LON = 8.5417;
    const WINT_LAT = 47.4988;
    const WINT_LON = 8.7237;

    let map = null;
    let mapMarker = null;
    let bitcoinChart = null;
    let weatherChart = null;

    let currentCat = "";
    let currentDog = "";
    let currentJoke = "";

    let favorites = readSaved("pulse-favorites", []);
    let actionCount = readSaved("pulse-actions", 0);

    let stationsCache = null;
    let stationsRequest = null;

    function readSaved(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch {
            return fallback;
        }
    }

    function saveData(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.warn("Speichern nicht möglich:", error);
        }
    }

    function countAction() {
        actionCount++;
        saveData("pulse-actions", actionCount);
        $("#action-count").text(actionCount);
    }

    $("#action-count").text(actionCount);


    // =====================================
    // DARK MODE
    // =====================================

    const darkMode = readSaved("pulse-dark-mode", false);

    function setTheme(dark) {
        $("body").toggleClass("dark-mode", dark);
        $("#theme-button").text(dark ? "☀️" : "🌙");
        saveData("pulse-dark-mode", dark);

        if (bitcoinChart) bitcoinChart.update();
        if (weatherChart) weatherChart.update();
    }

    setTheme(darkMode);

    $("#theme-button").click(function () {
        setTheme(!$("body").hasClass("dark-mode"));
    });


    // =====================================
    // FAVORITEN
    // =====================================

    function addFavorite(type, value) {

        if (!value) {
            alert("Lade zuerst ein Bild oder einen Witz.");
            return;
        }

        if (favorites.some(item =>
            item.type === type && item.value === value
        )) {
            alert("Bereits als Favorit gespeichert.");
            return;
        }

        favorites.push({
            id: Date.now() + "-" + Math.random(),
            type: type,
            value: value
        });

        saveData("pulse-favorites", favorites);
        renderFavorites();
    }

    function renderFavorites() {

        $("#favorite-count").text(favorites.length);

        const container = $("#favorites-list").empty();

        if (favorites.length === 0) {
            container.append(
                $("<div>")
                    .addClass("empty-favorites")
                    .text("Noch keine Favoriten gespeichert.")
            );
            return;
        }

        favorites.forEach(function (item) {

            const card = $("<div>").addClass("favorite-item");

            if (item.type === "cat" || item.type === "dog") {
                card.append(
                    $("<img>")
                        .attr("src", item.value)
                        .attr("alt", "Gespeichertes Tierbild")
                        .attr("loading", "lazy")
                );
            } else {
                card.append(
                    $("<p>").text(item.value)
                );
            }

            const removeButton = $("<button>")
                .text("Entfernen ×")
                .click(function () {
                    favorites = favorites.filter(
                        favorite => favorite.id !== item.id
                    );
                    saveData("pulse-favorites", favorites);
                    renderFavorites();
                });

            card.append(removeButton);
            container.append(card);
        });
    }

    $("#cat-save").click(function () {
        addFavorite("cat", currentCat);
    });

    $("#dog-save").click(function () {
        addFavorite("dog", currentDog);
    });

    $("#joke-save").click(function () {
        addFavorite("joke", currentJoke);
    });

    $("#clear-favorites").click(function () {
        if (favorites.length === 0) return;

        if (confirm("Alle Favoriten löschen?")) {
            favorites = [];
            saveData("pulse-favorites", favorites);
            renderFavorites();
        }
    });

    renderFavorites();


    // =====================================
    // 1. KATZENBILDER
    // =====================================

    $("#cat-button").click(function () {

        countAction();
        currentCat = "";

        $("#cat-result").text("Katzenbild wird geladen...");

        $.getJSON(
            "https://api.thecatapi.com/v1/images/search"
        )
        .done(function (data) {

            const url = data[0]?.url;

            if (!url) {
                $("#cat-result").text("Kein Bild gefunden.");
                return;
            }

            const image = $("<img>")
                .attr("src", url)
                .attr("alt", "Zufällige Katze");

            image.on("error", function () {
                currentCat = "";
                $("#cat-result").text(
                    "Bild konnte nicht angezeigt werden."
                );
            });

            image.on("load", function () {
                currentCat = url;
            });

            $("#cat-result").empty().append(image);
        })
        .fail(function () {
            $("#cat-result").text(
                "Katzenbild konnte nicht geladen werden."
            );
        });
    });


    // =====================================
    // 2. HUNDEBILDER
    // =====================================

    $("#dog-button").click(function () {

        countAction();
        currentDog = "";

        $("#dog-result").text("Hundebild wird geladen...");

        $.getJSON(
            "https://dog.ceo/api/breeds/image/random"
        )
        .done(function (data) {

            if (data.status !== "success" || !data.message) {
                $("#dog-result").text("Kein Bild gefunden.");
                return;
            }

            const image = $("<img>")
                .attr("src", data.message)
                .attr("alt", "Zufälliger Hund");

            image.on("load", function () {
                currentDog = data.message;
            });

            image.on("error", function () {
                currentDog = "";
                $("#dog-result").text(
                    "Bild konnte nicht angezeigt werden."
                );
            });

            $("#dog-result").empty().append(image);
        })
        .fail(function () {
            $("#dog-result").text(
                "Hundebild konnte nicht geladen werden."
            );
        });
    });


    // =====================================
    // 3. BITCOIN
    // =====================================

    $("#bitcoin-button").click(function () {

        countAction();

        $("#bitcoin-result").text("Kurs wird geladen...");

        $.getJSON(
            "https://api.coingecko.com/api/v3/simple/price",
            {
                ids: "bitcoin",
                vs_currencies: "usd,chf",
                include_24hr_change: "true"
            }
        )
        .done(function (data) {

            const bitcoin = data.bitcoin;

            if (!bitcoin) {
                $("#bitcoin-result").text(
                    "Keine Kursdaten verfügbar."
                );
                return;
            }

            const usd = new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD"
            }).format(bitcoin.usd);

            const chf = new Intl.NumberFormat("de-CH", {
                style: "currency",
                currency: "CHF"
            }).format(bitcoin.chf);

            const change = bitcoin.usd_24h_change;

            const result = $("#bitcoin-result").empty();

            result.append(
                $("<strong>").addClass("price-value")
                    .text(chf),
                $("<div>").text(usd)
            );

            if (typeof change === "number") {
                const changeText =
                    (change >= 0 ? "+" : "") +
                    change.toFixed(2) + "% in 24 Stunden";

                result.append(
                    $("<div>")
                        .css({
                            color: change >= 0 ? "#20a878" : "#e05c69",
                            fontWeight: "700"
                        })
                        .text(changeText)
                );
            }
        })
        .fail(function (xhr) {
            $("#bitcoin-result").text(
                xhr.status === 429
                    ? "Zu viele Anfragen. Bitte später erneut versuchen."
                    : "Bitcoin-Kurs konnte nicht geladen werden."
            );
        });

        // Historische Kursdaten für Diagramm
        $.getJSON(
            "https://api.coingecko.com/api/v3/coins/bitcoin/market_chart",
            {
                vs_currency: "chf",
                days: 7
            }
        )
        .done(function (data) {

            if (!Array.isArray(data.prices)) return;

            // Daten auf ungefähr 12 Punkte reduzieren
            const step = Math.max(
                1,
                Math.ceil(data.prices.length / 12)
            );

            const points = data.prices.filter(
                (_, index) => index % step === 0
            );

            const labels = points.map(point =>
                new Date(point[0]).toLocaleDateString("de-CH", {
                    day: "2-digit",
                    month: "2-digit"
                })
            );

            const values = points.map(point => point[1]);

            if (bitcoinChart) bitcoinChart.destroy();

            bitcoinChart = new Chart(
                document.getElementById("bitcoin-chart"),
                {
                    type: "line",
                    data: {
                        labels: labels,
                        datasets: [{
                            label: "Bitcoin CHF",
                            data: values,
                            borderColor: "#635bff",
                            backgroundColor: "rgba(99,91,255,0.1)",
                            tension: 0.35,
                            fill: true,
                            pointRadius: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false }
                        },
                        scales: {
                            x: {
                                ticks: { maxTicksLimit: 6 }
                            },
                            y: {
                                ticks: {
                                    callback: value =>
                                        Math.round(value).toLocaleString("de-CH")
                                }
                            }
                        }
                    }
                }
            );
        })
        .fail(function () {
            console.warn(
                "Historische Bitcoin-Daten nicht verfügbar."
            );
        });
    });


    // =====================================
    // 4. WETTER
    // =====================================

    $("#weather-button").click(function () {

        countAction();

        $("#weather-result").text("Wetter wird geladen...");

        $.getJSON(
            "https://api.open-meteo.com/v1/forecast",
            {
                latitude: LAT,
                longitude: LON,
                daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
                forecast_days: 5,
                timezone: "Europe/Zurich"
            }
        )
        .done(function (data) {

            const daily = data.daily;

            if (!daily || !daily.time?.length) {
                $("#weather-result").text(
                    "Keine Wetterdaten verfügbar."
                );
                return;
            }

            $("#weather-result").empty().append(
                $("<div>").addClass("weather-info").append(
                    $("<strong>").text("📍 Zürich"),
                    $("<div>").text(
                        "☀️ Max: " +
                        daily.temperature_2m_max[0] + " °C"
                    ),
                    $("<div>").text(
                        "❄️ Min: " +
                        daily.temperature_2m_min[0] + " °C"
                    ),
                    $("<div>").text(
                        "🌧️ Niederschlag: " +
                        daily.precipitation_sum[0] + " mm"
                    )
                )
            );

            if (weatherChart) weatherChart.destroy();

            weatherChart = new Chart(
                document.getElementById("weather-chart"),
                {
                    type: "line",
                    data: {
                        labels: daily.time.map(date =>
                            new Date(date + "T12:00:00")
                                .toLocaleDateString("de-CH", {
                                    weekday: "short"
                                })
                        ),
                        datasets: [
                            {
                                label: "Max °C",
                                data: daily.temperature_2m_max,
                                borderColor: "#f5a623",
                                tension: 0.3
                            },
                            {
                                label: "Min °C",
                                data: daily.temperature_2m_min,
                                borderColor: "#5797f5",
                                tension: 0.3
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: "bottom"
                            }
                        },
                        scales: {
                            y: {
                                ticks: {
                                    callback: value => value + "°"
                                }
                            }
                        }
                    }
                }
            );
        })
        .fail(function () {
            $("#weather-result").text(
                "Wetterdaten konnten nicht geladen werden."
            );
        });
    });



// =====================================
// 5. JOKE GENERATOR
// =====================================

$("#joke-button").click(function () {

    countAction();
    currentJoke = "";

    $("#joke-result").text("Witz wird geladen...");

    // Witz auf der Website anzeigen
    function displayJoke(setup, punchline) {

        currentJoke = setup + "\n" + punchline;

        $("#joke-result").empty().append(
            $("<div>").addClass("joke-text").append(
                $("<strong>").text(setup),
                $("<p>")
                    .addClass("mt-3 mb-0")
                    .text(punchline)
            )
        );
    }

    // Alternative API verwenden
    function loadAlternativeJoke() {

        $.ajax({
            url: "https://v2.jokeapi.dev/joke/Any",
            method: "GET",
            dataType: "json",
            data: {
                safe_mode: "",
                type: "twopart",
                lang: "en"
            },
            timeout: 10000
        })
        .done(function (data) {

            if (data.setup && data.delivery) {

                displayJoke(
                    data.setup,
                    data.delivery
                );

            } else {

                showLocalJoke();
            }
        })
        .fail(function () {

            showLocalJoke();
        });
    }

    // Lokale Witze als Absicherung
    function showLocalJoke() {

        const jokes = [
            {
                setup: "Warum können Geister so schlecht lügen?",
                punchline: "Weil man durch sie hindurchsieht!"
            },
            {
                setup: "Was macht ein Informatiker im Garten?",
                punchline: "Er pflanzt einen USB-Stick!"
            },
            {
                setup: "Warum war der Computer beim Arzt?",
                punchline: "Weil er einen Virus hatte!"
            },
            {
                setup: "Was sagt ein grosser Stift zum kleinen Stift?",
                punchline: "Wachs mal, Stift!"
            },
            {
                setup: "Warum nehmen Skelette nie an einem Streit teil?",
                punchline: "Weil sie keinen Mumm haben!"
            }
        ];

        const random = jokes[
            Math.floor(Math.random() * jokes.length)
        ];

        displayJoke(
            random.setup,
            random.punchline
        );
    }

    // Haupt-API
    $.ajax({
        url: "https://official-joke-api.appspot.com/random_joke",
        method: "GET",
        dataType: "json",
        timeout: 10000
    })
    .done(function (data) {

        if (data.setup && data.punchline) {

            displayJoke(
                data.setup,
                data.punchline
            );

        } else {

            loadAlternativeJoke();
        }
    })
    .fail(function () {

        loadAlternativeJoke();
    });

});

    // =====================================
    // 6. AKTIVITÄTEN
    // =====================================

    const activities = [
        { category: "indoor", text: "🎳 Geh eine Runde bowlen." },
        { category: "indoor", text: "🎬 Veranstalte einen Filmabend." },
        { category: "indoor", text: "🧩 Löse ein Puzzle." },
        { category: "indoor", text: "🎮 Organisiere einen Spieleabend." },
        { category: "indoor", text: "🍪 Backe deine Lieblingscookies." },
        { category: "outdoor", text: "🥾 Entdecke einen neuen Wanderweg." },
        { category: "outdoor", text: "📸 Mache eine Foto-Challenge." },
        { category: "outdoor", text: "🚲 Unternehme eine Velotour." },
        { category: "outdoor", text: "🌳 Entdecke einen neuen Park." },
        { category: "outdoor", text: "🏙️ Besuche eine neue Stadt." },
        { category: "creative", text: "🎨 Male ein eigenes Kunstwerk." },
        { category: "creative", text: "📷 Erstelle eine Fotocollage." },
        { category: "creative", text: "🕯️ Gestalte eine Kerze." },
        { category: "creative", text: "🎵 Erstelle eine neue Playlist." },
        { category: "creative", text: "✍️ Schreibe eine Kurzgeschichte." }
    ];

    let previousActivity = "";

    $("#activity-button").click(function () {

        countAction();

        const category = $("#activity-category").val();

        let options = activities.filter(activity =>
            category === "all" ||
            activity.category === category
        );

        if (options.length > 1) {
            options = options.filter(activity =>
                activity.text !== previousActivity
            );
        }

        const random = options[
            Math.floor(Math.random() * options.length)
        ];

        previousActivity = random.text;

        $("#activity-result").empty().append(
            $("<div>")
                .css({
                    fontSize: "19px",
                    fontWeight: "700",
                    color: "var(--text)"
                })
                .text(random.text)
        );
    });


    // =====================================
    // 7. NUMBER FACTS
    // =====================================

    $("#fact-button").click(function () {

        countAction();

        const input = $("#fact-number").val().trim();

        let number;

        if (input === "") {
            number = Math.floor(Math.random() * 1000);
        } else {
            number = Number(input);
        }

        if (!Number.isSafeInteger(number) ||
            number < 0 || number > 999999) {
            $("#fact-result").text(
                "Bitte eine ganze Zahl von 0 bis 999999 eingeben."
            );
            return;
        }

        $("#fact-result").text("Fun Fact wird geladen...");

        // Numbers API als Text abrufen
        $.ajax({
            url: "https://numbersapi.com/" +
                 number + "/trivia?json",
            method: "GET",
            dataType: "json"
        })
        .done(function (data) {
            $("#fact-result").text(
                data.text || "Kein Fakt verfügbar."
            );
        })
        .fail(function () {
            $("#fact-result").text(
                "Zahlen-Fakt konnte nicht geladen werden. " +
                "Die API erlaubt möglicherweise keinen Browserzugriff."
            );
        });
    });


    // =====================================
    // 8. LADESTATIONEN
    // =====================================

    const CHARGING_URL =
        "https://data.geo.admin.ch/" +
        "ch.bfe.ladestellen-elektromobilitaet/" +
        "data/ch.bfe.ladestellen-elektromobilitaet_de.json";


    function distanceKm(lat1, lon1, lat2, lon2) {

        const rad = Math.PI / 180;

        const dLat = (lat2 - lat1) * rad;
        const dLon = (lon2 - lon1) * rad;

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * rad) *
            Math.cos(lat2 * rad) *
            Math.sin(dLon / 2) ** 2;

        return 6371 * 2 * Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );
    }


    // Hilfsfunktion für verschiedene API-Feldtypen

    function getText(value) {

        if (typeof value === "string") return value;
        if (typeof value === "number") return String(value);

        if (Array.isArray(value)) {
            return value.map(getText)
                .filter(Boolean)
                .join(", ");
        }

        if (value && typeof value === "object") {
            return getText(
                value.de ||
                value.value ||
                value.text ||
                value.name ||
                ""
            );
        }

        return "";
    }


    // API-Eigenschaften lesen
    // Auch unterschiedliche Schreibweisen unterstützen

    function getProperty(properties, names) {

        for (const name of names) {
            if (properties[name] != null) {
                const value = getText(properties[name]);
                if (value) return value;
            }
        }

        const keys = Object.keys(properties);

        for (const name of names) {
            const found = keys.find(
                key => key.toLowerCase() === name.toLowerCase()
            );

            if (found) {
                const value = getText(properties[found]);
                if (value) return value;
            }
        }

        return "";
    }


    function normalizeStations(data) {

        if (!Array.isArray(data.features)) {
            throw new Error("Ungültiges GeoJSON-Format.");
        }

        const stations = [];
        const seen = new Set();

        data.features.forEach(function (feature) {

            const geometry = feature.geometry;
            const p = feature.properties || {};

            if (geometry?.type !== "Point" ||
                !Array.isArray(geometry.coordinates)) {
                return;
            }

            const lon = Number(geometry.coordinates[0]);
            const lat = Number(geometry.coordinates[1]);

            if (!Number.isFinite(lat) ||
                !Number.isFinite(lon)) {
                return;
            }

            if (lat < 45 || lat > 48 ||
                lon < 5 || lon > 11) {
                return;
            }

            const key = lat.toFixed(6) +
                        "," + lon.toFixed(6);

            if (seen.has(key)) return;
            seen.add(key);

            const name = getProperty(p, [
                "ChargingStationName",
                "ChargingStationNames",
                "stationName",
                "station_name",
                "operatorName",
                "OperatorName",
                "operator",
                "name",
                "title",
                "description"
            ]);

            const address = getProperty(p, [
                "address",
                "street",
                "streetName",
                "location",
                "AddressLine1"
            ]);

            // Wenn kein Name geliefert wird,
            // Standort anhand der Adresse benennen.
            const displayName =
                name || address || "Ladestation";

            stations.push({
                lat: lat,
                lon: lon,
                name: displayName,
                address: address,
                properties: p
            });
        });

        return stations;
    }


    function loadStations() {

        if (stationsCache !== null) {
            return $.Deferred()
                .resolve(stationsCache)
                .promise();
        }

        if (stationsRequest) return stationsRequest;

        stationsRequest = $.getJSON(CHARGING_URL)
            .then(function (data) {

                const stations = normalizeStations(data);

                if (!stations.length) {
                    throw new Error("Keine Ladestationen gefunden.");
                }

                stationsCache = stations;

                // Zur Kontrolle echte Feldnamen anzeigen
                console.log(
                    "Beispiel einer Ladestation:",
                    data.features[0]?.properties
                );

                return stations;
            });

        stationsRequest.always(function () {
            stationsRequest = null;
        });

        return stationsRequest;
    }


    function showNearest(lat, lon, locationName) {

        $("#charging-result").text(
            "Ladestationen werden gesucht..."
        );

        loadStations()
        .done(function (stations) {

            const closest = stations.map(station => ({
                ...station,
                distance: distanceKm(
                    lat, lon, station.lat, station.lon
                )
            }))
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 5);

            const list = $("<ol>").addClass("station-list");

            closest.forEach(function (station) {

                const item = $("<li>");

                const button = $("<button>")
                    .addClass("station-link")
                    .text(station.name)
                    .click(function () {
                        showMap(
                            station.lat,
                            station.lon,
                            station.name
                        );
                    });

                item.append(button);

                if (station.address &&
                    station.address !== station.name) {
                    item.append(
                        $("<div>")
                            .addClass("station-details")
                            .text(station.address)
                    );
                }

                item.append(
                    $("<div>")
                        .addClass("station-details")
                        .text(
                            station.distance.toFixed(2) +
                            " km entfernt (Luftlinie)"
                        )
                );

                list.append(item);
            });

            $("#charging-result").empty().append(
                $("<strong>")
                    .addClass("station-heading")
                    .text(
                        "5 nächste Ladestationen zu " +
                        locationName
                    ),
                list
            );
        })
        .fail(function (error) {

            console.error("Ladestationen:", error);

            $("#charging-result").text(
                "Ladestationen konnten nicht geladen werden."
            );
        });
    }


    $("#charging-button").click(function () {
        countAction();
        showNearest(
            WINT_LAT,
            WINT_LON,
            "Winterthur"
        );
    });


    // =====================================
    // 9. PLZ- UND ORTSSUCHE
    // =====================================

    function searchLocation(query) {

        return $.getJSON(
            "https://api3.geo.admin.ch/rest/services/api/SearchServer",
            {
                searchText: query,
                type: "locations",
                origins: "zipcode,gg25",
                limit: 20
            }
        )
        .then(function (data) {

            const results = data.results || [];

            const match = results.find(function (result) {

                const a = result.attrs || {};

                return a.lat != null &&
                       a.lon != null &&
                       Number.isFinite(Number(a.lat)) &&
                       Number.isFinite(Number(a.lon));
            });

            if (!match) {
                throw new Error("Ort nicht gefunden.");
            }

            return {
                lat: Number(match.attrs.lat),
                lon: Number(match.attrs.lon)
            };
        });
    }


    $("#postcode-button").click(function () {

        countAction();

        const postcode = $("#postcode-input").val().trim();

        if (!/^\d{4}$/.test(postcode)) {
            $("#charging-result").text(
                "Bitte eine vierstellige PLZ eingeben."
            );
            return;
        }

        $("#charging-result").text("PLZ wird gesucht...");

        searchLocation(postcode)
        .done(function (location) {
            showNearest(
                location.lat,
                location.lon,
                "PLZ " + postcode
            );
        })
        .fail(function () {
            $("#charging-result").text(
                "PLZ konnte nicht gefunden werden."
            );
        });
    });

    $("#postcode-input").on("keydown", function (event) {
        if (event.key === "Enter") {
            $("#postcode-button").click();
        }
    });


    // =====================================
    // 10. INTERAKTIVE KARTE
    // =====================================

    function showMap(lat, lon, label) {

        $("#map-result").addClass("d-none");
        $("#map").removeClass("d-none");

        if (map === null) {

            map = L.map("map").setView([lat, lon], 13);

            L.tileLayer(
                "https://wmts.geo.admin.ch/1.0.0/" +
                "ch.swisstopo.pixelkarte-farbe/" +
                "default/current/3857/{z}/{x}/{y}.jpeg",
                {
                    attribution: "&copy; swisstopo",
                    maxZoom: 18
                }
            ).addTo(map);

        } else {
            map.setView([lat, lon], 15);
        }

        if (mapMarker) map.removeLayer(mapMarker);

        mapMarker = L.marker([lat, lon])
            .addTo(map)
            .bindPopup(
                $("<div>").text(label).html()
            )
            .openPopup();

        setTimeout(function () {
            map.invalidateSize();
        }, 150);

        document.getElementById("map").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }


    $("#map-button").click(function () {
        countAction();
        showMap(LAT, LON, "Zürich");
    });


    $("#place-button").click(function () {

        countAction();

        const place = $("#place-input").val().trim();

        if (!place) {
            alert("Bitte einen Ort eingeben.");
            return;
        }

        searchLocation(place)
        .done(function (location) {
            showMap(
                location.lat,
                location.lon,
                place
            );
        })
        .fail(function () {
            alert("Ort konnte nicht gefunden werden.");
        });
    });

    $("#place-input").on("keydown", function (event) {
        if (event.key === "Enter") {
            $("#place-button").click();
        }
    });

});