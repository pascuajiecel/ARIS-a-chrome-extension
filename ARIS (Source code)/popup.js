var ArisExt = chrome || browser,
    tab = null,
    modes = ["simulate", "daltonize", "simulateDaltonized"],
    types = ["default", "protanomaly", "deuteranomaly", "tritanomaly"];

function hasClassName(el, classname) {
    "use strict";
    var i, n,
        cn = el.getAttribute('class') || '';
    cn = cn.split(' ');

    for (i = 0, n = cn.length; i < n; ++i) {
        if (cn[i] !== '' && cn[i] === classname) {
            return true;
        }
    }
    return false;
}
function addClassName(el, classname) {
    "use strict";
    if (!hasClassName(el, classname)) {
        var cn = (el.getAttribute('class') === null ? '' : el.getAttribute('class')) + ' ' + classname;
        el.setAttribute('class', cn);
    }
}
function removeClassName(el, classname) {
    "use strict";
    var new_cn = [], i, n,
        cn = el.getAttribute('class') || '';
    cn = cn.split(' ');

    for (i = 0, n = cn.length; i < n; ++i) {
        if (cn[i] !== '' && cn[i] !== classname) {
            new_cn.push(cn[i]);
        }
    }
    new_cn = new_cn.join(' ');
    el.setAttribute('class', new_cn);
}
function isValidInput(items) {
    "use strict";

    return ((items.mode && modes.indexOf(items.mode) !== -1)
        && (items.type && types.indexOf(items.type) !== -1)
        && (items.SimS && !Number.isNaN(items.SimS) && items.SimS >= 0 && items.SimS <= 100)
        && (items.ColStrength && !Number.isNaN(items.ColStrength) && items.ColStrength >= 0 && items.ColStrength <= 100)
        && (items.image === true || items.image === false));

}
function getSetup() {
    "use strict";
    return {
        "type": document.querySelector('input[name="type"]:checked').value,
        "mode": document.querySelector('input[name="mode"]:checked').value,
        "ColStrength": document.getElementById('ARIS-ColStrength').value,
        "SimS": document.getElementById('ARIS-SimS').value,
        "image": document.getElementById('ARIS-img').checked
    };
}
function optionsChanged() {
    "use strict";
    var index,
        setup = getSetup();
    if (isValidInput(setup)) {
        ArisExt.tabs.sendMessage(tab, {action: "setSetup", "setup": setup});
        index = modes.indexOf(setup.mode);
        document.getElementById("ARIS-SimS").disabled = (index === 1);
        document.getElementById("ARIS-ColStrength").disabled = (index === 0);
    }
}
function showSaveMessage(hide) {
    "use strict";
    var but = document.getElementById('ARIS-savebutton');
    if (hide) {
        removeClassName(but, 'ARIS-saving');
        but.innerText = 'Save settings';
    } else {
        addClassName(but, 'ARIS-saving');
        but.innerText = 'Settings saved';
    }
}
function saveSettings() {
    "use strict";
    var setup = getSetup();
    if (isValidInput(setup) && !hasClassName(document.getElementById('ARIS-savebutton'), 'ARIS-saving')) {
        ArisExt.storage.sync.set(setup,
            function () {
                showSaveMessage();
                setTimeout(function () {
                    showSaveMessage(true);
                }, 1250);
            });
    }
}
/* for label in slider*/
document.addEventListener("DOMContentLoaded", function() {
    var slider = document.getElementById("ARIS-ColStrength");
    var label = document.getElementById("color-strength-value");

    function updateColorStrengthLabel() {
        label.textContent = slider.value;
    }

    // Update label and slider value when user moves it
    if (slider) {
        slider.addEventListener("input", updateColorStrengthLabel);
        updateColorStrengthLabel();
    }
});



ArisExt.runtime.onMessage.addListener(function (message) {
    'use strict';
    switch (message.action) {
    case "currentSetup":
        if (isValidInput(message.setup)) {
            document.getElementById('ARIS-img').checked = message.setup.image;
            document.getElementById("ARIS-SimS").value = message.setup.SimS;
            document.getElementById("ARIS-ColStrength").value = message.setup.ColStrength;
            document.getElementById("color-strength-value").textContent = message.setup.ColStrength;

            document.getElementById("ARIS-default").checked  = (message.setup.type === "default");
            document.getElementById("ARIS-deuteranomaly").checked  = (message.setup.type === "deuteranomaly");
            document.getElementById("ARIS-protanomaly").checked = (message.setup.type === "protanomaly");
            document.getElementById("ARIS-tritanomaly").checked = (message.setup.type === "tritanomaly");
            document.getElementById("ARIS-simulate").checked = (message.setup.mode === "simulate");
            document.getElementById("ARIS-daltonize").checked = (message.setup.mode === "daltonize");
            

            document.getElementById('ARIS-img').addEventListener('change', optionsChanged);
            document.getElementById("ARIS-SimS").addEventListener('input', optionsChanged);
            document.getElementById("ARIS-ColStrength").addEventListener('input', optionsChanged);
            document.getElementById("ARIS-default").addEventListener('change', optionsChanged);
            document.getElementById("ARIS-deuteranomaly").addEventListener('change', optionsChanged);
            document.getElementById("ARIS-protanomaly").addEventListener('change', optionsChanged);
            document.getElementById("ARIS-tritanomaly").addEventListener('change', optionsChanged);
            document.getElementById("ARIS-simulate").addEventListener('change', optionsChanged);
            document.getElementById("ARIS-daltonize").addEventListener('change', optionsChanged);
           

            document.getElementById('ARIS-savebutton').addEventListener('click', saveSettings);
            optionsChanged();
        }

        break;
    }
});

document.addEventListener('DOMContentLoaded', function () {
    'use strict';
    ArisExt.tabs.query({active: true, currentWindow: true}, function (tabs) {
        console.log("tab stuff");
        tab = tabs[0].id;
        ArisExt.tabs.sendMessage(tab, {action: "getSetup"});
    });

      
});


