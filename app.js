
$(document).ready(function () {

    // ==========================================
    // FESTE KOORDINATEN
    // ==========================================

    const LAT = 47.3769;
    const LON = 8.5417;

    const WINT_LAT = 47.4988;
    const WINT_LON = 8.7237;

    let map = null;
    let mapMarker = null;
    let chargingStations = null;


    // ==========================================
    // 1. KATZENBILD API
    // ==========================================

    $("#cat-button").click(function () {

        $("#cat-result").text("Bild wird geladen...");

        $.getJSON(
            "https://api.thecatapi.com/v1/images/search"
        )
        .done(function (data) {

            if (!data.length || !data[0].url) {
                $("#cat-result").text("Kein Bild gefunden.");
                return;
            }

            const imageUrl = data[0].url;

            const image = $("<img>")
                .attr("src", imageUrl)
                .attr("alt", "Zufälliges Katzenbild")
                .addClass("img-fluid rounded");

            image.on("error", function () {
                $("#cat-result").text(
                    "Das Bild konnte nicht angezeigt werden."
                );
            });

            $("#cat-result").empty().append(image);

        })
        .fail(function () {
            $("#cat-result").text(
                "Das Katzenbild konnte nicht geladen werden."
            );
        });

    });


    // ==========================================
    // 2. BITCOIN API
    // ==========================================

    $("#bitcoin-button").click(function () {

        $("#bitcoin-result").text("Preis wird geladen...");

        const url =
            "https://api.coingecko.com/api/v3/simple/price" +
            "?ids=bitcoin&vs_currencies=usd,chf";

        $.getJSON(url)
        .done(function (data) {

            if (!data.bitcoin) {
                $("#bitcoin-result").text(
                    "Keine Preisdaten verfügbar."
                );
                return;
            }

            const usd = data.bitcoin.usd;
            const chf = data.bitcoin.chf;

            const usdText = new Intl.NumberFormat(
                "en-US",
                {
                    style: "currency",
                    currency: "USD"
                }
            ).format(usd);

            const chfText = new Intl.NumberFormat(
                "de-CH",
                {
                    style: "currency",
                    currency: "CHF"
                }
            ).format(chf);

            $("#bitcoin-result").empty().append(
                $("<div>").addClass("price-value")
                    .text("USD: " + usdText),

                $("<div>").addClass("price-value")
                    .text("CHF: " + chfText)
            );

        })
        .fail(function (xhr) {

            const message = xhr.status === 429
                ? "Zu viele Anfragen. Bitte später erneut versuchen."
                : "Bitcoin-Preis konnte nicht geladen werden.";

            $("#bitcoin-result").text(message);

        });

    });


    // ==========================================
    // 3. WETTER API
    // ==========================================

    $("#weather-button").click(function () {

        $("#weather-result").text("Wetter wird geladen...");

        $.getJSON(
            "https://api.open-meteo.com/v1/forecast",
            {
                latitude: LAT,
                longitude: LON,
                daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
                forecast_days: 1,
                timezone: "Europe/Zurich"
            }
        )
        .done(function (data) {

            const weather = data.daily;

            if (!weather ||
                weather.temperature_2m_max?.[0] == null ||
                weather.temperature_2m_min?.[0] == null ||
                weather.precipitation_sum?.[0] == null) {

                $("#weather-result").text(
                    "Keine Wetterdaten verfügbar."
                );
                return;
            }

            const max = weather.temperature_2m_max[0];
            const min = weather.temperature_2m_min[0];
            const rain = weather.precipitation_sum[0];

            $("#weather-result").empty().append(
                $("<div>").addClass("weather-info").append(
                    $("<strong>").text("Zürich, CH"),
                    $("<div>").text(
                        "Heute: Tmax " + max +
                        " °C, Tmin " + min + " °C"
                    ),
                    $("<div>").text(
                        "Niederschlag: " +
                        Number(rain).toFixed(1) + " mm"
                    )
                )
            );

        })
        .fail(function () {

            $("#weather-result").text(
                "Wetterdaten konnten nicht geladen werden."
            );

        });

    });


    // ==========================================
    // 4. STROM-TANKSTELLEN
    // ==========================================

    const CHARGING_URL =
        "https://data.geo.admin.ch/" +
        "ch.bfe.ladestellen-elektromobilitaet/" +
        "data/ch.bfe.ladestellen-elektromobilitaet.json";


    // Entfernung zwischen zwei Koordinaten
    // Berechnung mit der Haversine-Formel

    function distanceKm(lat1, lon1, lat2, lon2) {

        const rad = Math.PI / 180;

        const dLat = (lat2 - lat1) * rad;
        const dLon = (lon2 - lon1) * rad;

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * rad) *
            Math.cos(lat2 * rad) *
            Math.sin(dLon / 2) ** 2;

        return 6371 * 2 *
            Math.atan2(
                Math.sqrt(a),
                Math.sqrt(1 - a)
            );
    }


    // Daten aus der JSON-Datei vereinheitlichen

    function normalizeStations(raw) {

        let entries = [];

        if (Array.isArray(raw)) {
            entries = raw;
        } else if (Array.isArray(raw.features)) {
            entries = raw.features;
        } else if (Array.isArray(raw.data)) {
            entries = raw.data;
        } else if (Array.isArray(raw.EVSEData)) {
            entries = raw.EVSEData;
        }

        const stations = [];

        entries.forEach(function (item, index) {

            const groups = item.EVSEDataRecord
                ? [].concat(item.EVSEDataRecord)
                : [item];

            groups.forEach(function (record) {

                const p = record.properties || record;
                const address = p.AddressInfo || {};
                const geometry = record.geometry;

                let lat;
                let lon;

                if (geometry &&
                    geometry.type === "Point" &&
                    Array.isArray(geometry.coordinates)) {

                    lon = Number(geometry.coordinates[0]);
                    lat = Number(geometry.coordinates[1]);

                } else {

                    const position =
                        p.GeoCoordinates ||
                        p.geoCoordinates ||
                        {};

                    lat = Number(
                        position.Google?.split(",")[0] ??
                        position.lat ??
                        p.latitude ??
                        p.Latitude ??
                        p.lat
                    );

                    lon = Number(
                        position.Google?.split(",")[1] ??
                        position.lon ??
                        p.longitude ??
                        p.Longitude ??
                        p.lon
                    );
                }

                if (!Number.isFinite(lat) ||
                    !Number.isFinite(lon) ||
                    Math.abs(lat) > 90 ||
                    Math.abs(lon) > 180) {
                    return;
                }

                stations.push({
                    lat: lat,
                    lon: lon,
                    name: String(
                        p.name ||
                        p.Name ||
                        p.stationName ||
                        p.OperatorName ||
                        p.ChargingStationNames?.[0]?.value ||
                        "Ladestation " + (index + 1)
                    ),
                    address: String(
                        address.Title ||
                        p.address ||
                        p.Address ||
                        p.Street ||
                        ""
                    )
                });

            });

        });

        return stations;
    }


    // JSON-Daten laden

    function loadStations() {

        if (chargingStations !== null) {
            return $.Deferred()
                .resolve(chargingStations)
                .promise();
        }

        return $.getJSON(CHARGING_URL)
            .then(function (data) {

                chargingStations = normalizeStations(data);

                if (chargingStations.length === 0) {
                    throw new Error(
                        "Keine gültigen Koordinaten gefunden."
                    );
                }

                return chargingStations;
            });
    }


    // Fünf nächstgelegene Stationen anzeigen

    function showNearest(lat, lon, locationName) {

        $("#charging-result").text(
            "Ladestationen werden geladen..."
        );

        loadStations()
        .done(function (stations) {

            const closest = stations.map(function (station) {

                return {
                    ...station,
                    distance: distanceKm(
                        lat,
                        lon,
                        station.lat,
                        station.lon
                    )
                };

            })
            .sort(function (a, b) {
                return a.distance - b.distance;
            })
            .slice(0, 5);

            const list = $("<ol>").addClass("station-list");

            closest.forEach(function (station) {

                const button = $("<button>")
                    .attr("type", "button")
                    .addClass("station-link")
                    .text(
                        station.name +
                        " – " +
                        station.distance.toFixed(2) +
                        " km"
                    );

                button.click(function () {

                    showMap(
                        station.lat,
                        station.lon,
                        station.name
                    );

                });

                const item = $("<li>").append(button);

                if (station.address) {
                    item.append(
                        $("<div>")
                            .addClass("small text-muted")
                            .text(station.address)
                    );
                }

                list.append(item);
            });

            $("#charging-result")
                .empty()
                .append(
                    $("<strong>").text(
                        "5 nächste Ladestationen zu " +
                        locationName
                    ),
                    list
                );

        })
        .fail(function () {

            $("#charging-result").text(
                "Ladestationen konnten nicht geladen " +
                "oder verarbeitet werden."
            );

        });
    }


    // Button: Stationen bei Winterthur

    $("#charging-button").click(function () {

        showNearest(
            WINT_LAT,
            WINT_LON,
            "Winterthur"
        );

    });


    // ==========================================
    // ZUSATZAUFGABE: ORT UND PLZ SUCHEN
    // ==========================================

    function searchLocation(query) {

        return $.getJSON(
            "https://api3.geo.admin.ch/rest/services/api/SearchServer",
            {
                searchText: query,
                type: "locations",
                limit: 10,
                origins: "zipcode,gg25"
            }
        )
        .then(function (data) {

            const results = data.results || [];

            const match = results.find(function (result) {

                const attrs = result.attrs || {};

                return Number.isFinite(Number(attrs.lat)) &&
                       Number.isFinite(Number(attrs.lon)) &&
                       attrs.lat != null &&
                       attrs.lon != null;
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


    // Ladestationen anhand PLZ suchen

    $("#postcode-button").click(function () {

        const postcode = $("#postcode-input").val().trim();

        if (!/^\d{4}$/.test(postcode)) {

            $("#charging-result").text(
                "Bitte eine vierstellige Schweizer PLZ eingeben."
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


    // ==========================================
    // 5. LEAFLET KARTE
    // ==========================================

    function showMap(lat, lon, label) {

        // Platzhalter ausblenden
        $("#map-result").addClass("d-none");

        // Kartencontainer einblenden
        $("#map").removeClass("d-none");

        if (map === null) {

            // Karte erstmals erstellen
            map = L.map("map").setView(
                [lat, lon],
                13
            );

            // Schweizer Kartenmaterial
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

            // Bestehende Karte neu zentrieren
            map.setView([lat, lon], 15);
        }

        // Alten Marker entfernen
        if (mapMarker !== null) {
            map.removeLayer(mapMarker);
        }

        // Neuen Marker setzen
        mapMarker = L.marker([lat, lon])
            .addTo(map)
            .bindPopup(label)
            .openPopup();

        // Kartengrösse aktualisieren
        setTimeout(function () {
            map.invalidateSize();
        }, 100);

        // Zur Karte scrollen
        document.getElementById("map").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }


    // Button: Karte von Zürich

    $("#map-button").click(function () {

        showMap(
            LAT,
            LON,
            "Zürich"
        );

    });


    // Zusatzaufgabe: Karte nach Ort zentrieren

    $("#place-button").click(function () {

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

});
