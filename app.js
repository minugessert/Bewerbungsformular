
$(document).ready(function() {

    // Katzenbild-API
    $("#cat-button").click(function() {

        // Platzhalter während des Ladens ersetzen
        $("#cat-result").text("Katzenbild wird geladen...");

        // API aufrufen
        $.getJSON(
            "https://api.thecatapi.com/v1/images/search",
            function(data) {

                // Bild-URL aus der API-Antwort lesen
                const imageUrl = data[0].url;

                // Alten Inhalt entfernen
                $("#cat-result").empty();

                // Neues Bild erstellen und anzeigen
                $("<img>")
                    .attr("src", imageUrl)
                    .attr("alt", "Zufälliges Katzenbild")
                    .addClass("img-fluid rounded")
                    .appendTo("#cat-result");

            }
        ).fail(function() {

            // Fehlermeldung anzeigen
            $("#cat-result").text(
                "Fehler: Das Katzenbild konnte nicht geladen werden."
            );

        });

    });

});
