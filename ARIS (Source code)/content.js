/*
 * The implementation is based on the research by:
 * Machado, G. M., Oliveira, M. M., & Fernandes, L. A. F. (2009).
 * A physiologically-based model for simulation of color vision deficiency.
 * IEEE Transactions on Visualization and Computer Graphics, 15(6), 1291–1298.
 * Retrieved from http://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
 */

var ArisExt = chrome || browser;
var ARIS = (function () {
    "use strict";
    var modes = ["simulate", "daltonize"],
        types = ["default", "protanomaly", "deuteranomaly", "tritanomaly"],
        SetBody = {},
        Matrix = (function () {
            var interpolate = function (x1, x2, y1, y2, x) {
                    return ((y2 - y1) / (x2 - x1) * (x - x1) + y1);
                },
                body = {
                    "interpol" : function (A, B, percentage) {
                        var i, j, n, m, matrix = [];

                        for (i = 0, n = A.length; i < n; ++i) {
                            matrix[i] = [];
                            for (j = 0, m = A[i].length; j < m; ++j) {
                                matrix[i][j] = interpolate(0, 1, A[i][j], B[i][j], percentage / 100);
                            }
                        }
                        return matrix;
                    },
                    "eye" : function (n) {
                        var matrix = [], i, j;
                        for (i = 0; i < n; ++i) {
                            matrix[i] = [];
                            for (j = 0; j < n; ++j) {
                                matrix[i][j] = (i === j ? 1 : 0);
                            }
                        }
                        return matrix;
                    },
                    "dot" : function (A, B) {
                        var i, j, n, m, k, l, matrix = [];

                        for (i = 0, n = B[0].length; i < n; ++i) {
                            matrix[i] = [];
                            for (j = 0, m = A[i].length; j < m; ++j) {
                                matrix[i][j] = 0;
                                for (k = 0, l = A[i].length; k < l; ++k) {
                                    matrix[i][j] += A[i][k] * B[k][j];
                                }
                            }
                        }
                        return matrix;
                    },
                    "algebra" : function (A, B, mode) {
                        var i, j, n, m, matrix = [];

                        for (i = 0, n = B[0].length; i < n; ++i) {
                            matrix[i] = [];
                            for (j = 0, m = A[i].length; j < m; ++j) {
                                switch (mode) {
                                case "add":
                                    matrix[i][j] = A[i][j] + B[i][j];
                                    break;
                                case "substract":
                                    matrix[i][j] = A[i][j] - B[i][j];
                                    break;
                                case "multiply":
                                    matrix[i][j] = A[i][j] * B[i][j];
                                    break;
                                }
                            }
                        }
                        return matrix;
                    },
                    "add" : function (A, B) {
                        return body.algebra(A, B, "add");
                    },
                    "substract" : function (A, B) {
                        return body.algebra(A, B, "substract");
                    },
                    "multiply" : function (A, B) {
                        return body.algebra(A, B, "multiply");
                    }
                };
            return body;
        }()),
        Controller,
        Model = (function () {
            var body = {},
                on = false,
                mode = "",
                type = "",
                init = false,
                SimS = -1,
                ColStrength = -1,
                image = false,
                style = document.createElement('style'),
                svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
                filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter'),
                feColorMatrix = document.createElementNS('http://www.w3.org/2000/svg', 'feColorMatrix'),
                default_target = 'body > *',
                createFeMatrix = function (matrix) {
                    var i, n, j, m, FeMatrix = '';
                    for (i = 0, n = 4; i < n; ++i) {
                        if (matrix[i] !== undefined) {
                            for (j = 0, m = 5; j < m; ++j) {
                                if (matrix[i][j] !== undefined) {
                                    FeMatrix += ' ' + matrix[i][j];
                                } else {
                                    FeMatrix += ' 0';
                                }
                            }
                        } else {
                            FeMatrix += ' 0 0 0 1 0';
                        }
                    }
                    return FeMatrix;
                },
                getCompensation = function (type) {
                    var matrices = {
                            protanomaly : [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]],
                            deuteranomaly : [[1, 0.7, 0], [0, 0, 0], [0, 0.7, 1]],
                            tritanomaly : [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]]

                        },
                        matrix = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

                    if (-1 !== types.indexOf(type)) {
                        matrix = matrices[type];
                    }
                    return matrix;
                },
                getColorDeficiencyMatrix = function (type, severity) {

                    var matrices = {
                            protanomaly : [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.856167, 0.182038, -0.038205], [0.029342, 0.955115, 0.015544], [-0.00288, -0.001563, 1.004443]], [[0.734766, 0.334872, -0.069637], [0.05184, 0.919198, 0.028963], [-0.004928, -0.004209, 1.009137]], [[0.630323, 0.465641, -0.095964], [0.069181, 0.890046, 0.040773], [-0.006308, -0.007724, 1.014032]], [[0.539009, 0.579343, -0.118352], [0.082546, 0.866121, 0.051332], [-0.007136, -0.011959, 1.019095]], [[0.458064, 0.679578, -0.137642], [0.092785, 0.846313, 0.060902], [-0.007494, -0.016807, 1.024301]], [[0.38545, 0.769005, -0.154455], [0.100526, 0.829802, 0.069673], [-0.007442, -0.02219, 1.029632]], [[0.319627, 0.849633, -0.169261], [0.106241, 0.815969, 0.07779], [-0.007025, -0.028051, 1.035076]], [[0.259411, 0.923008, -0.18242], [0.110296, 0.80434, 0.085364], [-0.006276, -0.034346, 1.040622]], [[0.203876, 0.990338, -0.194214], [0.112975, 0.794542, 0.092483], [-0.005222, -0.041043, 1.046265]], [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]],
                            deuteranomaly : [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.866435, 0.177704, -0.044139], [0.049567, 0.939063, 0.01137], [-0.003453, 0.007233, 0.99622]], [[0.760729, 0.319078, -0.079807], [0.090568, 0.889315, 0.020117], [-0.006027, 0.013325, 0.992702]], [[0.675425, 0.43385, -0.109275], [0.125303, 0.847755, 0.026942], [-0.00795, 0.018572, 0.989378]], [[0.605511, 0.52856, -0.134071], [0.155318, 0.812366, 0.032316], [-0.009376, 0.023176, 0.9862]], [[0.547494, 0.607765, -0.155259], [0.181692, 0.781742, 0.036566], [-0.01041, 0.027275, 0.983136]], [[0.498864, 0.674741, -0.173604], [0.205199, 0.754872, 0.039929], [-0.011131, 0.030969, 0.980162]], [[0.457771, 0.731899, -0.18967], [0.226409, 0.731012, 0.042579], [-0.011595, 0.034333, 0.977261]], [[0.422823, 0.781057, -0.203881], [0.245752, 0.709602, 0.044646], [-0.011843, 0.037423, 0.974421]], [[0.392952, 0.82361, -0.216562], [0.263559, 0.69021, 0.046232], [-0.01191, 0.040281, 0.97163]], [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]],
                            tritanomaly : [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.92667, 0.092514, -0.019184], [0.021191, 0.964503, 0.014306], [0.008437, 0.054813, 0.93675]], [[0.89572, 0.13333, -0.02905], [0.029997, 0.9454, 0.024603], [0.013027, 0.104707, 0.882266]], [[0.905871, 0.127791, -0.033662], [0.026856, 0.941251, 0.031893], [0.01341, 0.148296, 0.838294]], [[0.948035, 0.08949, -0.037526], [0.014364, 0.946792, 0.038844], [0.010853, 0.193991, 0.795156]], [[1.017277, 0.027029, -0.044306], [-0.006113, 0.958479, 0.047634], [0.006379, 0.248708, 0.744913]], [[1.104996, -0.046633, -0.058363], [-0.032137, 0.971635, 0.060503], [0.001336, 0.317922, 0.680742]], [[1.193214, -0.109812, -0.083402], [-0.058496, 0.97941, 0.079086], [-0.002346, 0.403492, 0.598854]], [[1.257728, -0.139648, -0.118081], [-0.078003, 0.975409, 0.102594], [-0.003316, 0.501214, 0.502102]], [[1.278864, -0.125333, -0.153531], [-0.084748, 0.957674, 0.127074], [-0.000989, 0.601151, 0.399838]], [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]]
                        },
                        mat =  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
                        severityIndex = Math.floor(severity / 10),
                        interpolScale = 0.1 * (severity - 10 * severityIndex);
                    if (-1 !== ["protanomaly", "deuteranomaly", "tritanomaly"].indexOf(type)) {
                        if (severity <= 0) {
                            mat = matrices[type][0];
                        } else if (severity >= 100) {
                            mat = matrices[type][10];
                        } else {
                            mat = Matrix.interpol(matrices[type][severityIndex], matrices[type][severityIndex], interpolScale);
                        }
                    }
                    return mat;
                },
                setStyleSheetTarget = function () {
                    var i, n, sheet = style.sheet;
                    for (i = 0, n = sheet.cssRules.length; i < n; ++i) {
                        sheet.deleteRule(i);
                    }
                    if (type !== "default") {
                        sheet.insertRule((image ? 'img' : default_target) + " { filter: url('#ARIS_filter')}", 0);
                    }
                },
                updateFilter = function () {
                    var sim = getColorDeficiencyMatrix(type, SimS),
                        compensateSim = getColorDeficiencyMatrix(type, ColStrength),
                        compensate = getCompensation(type),
                        matrix;
                    switch (mode) {
                    case "simulate":
                        matrix = sim;
                        break;
                    case "daltonize":
                        matrix = Matrix.add(Matrix.substract(compensate, Matrix.dot(compensate, compensateSim)), Matrix.eye(3));
                        break;
                    default:
                        matrix = Matrix.eye(3);
                        break;
                    }
                    feColorMatrix.setAttribute('values', createFeMatrix(matrix, type));

                };
            body = {
                "setSetup": function (s) {
                    var is_valid = ((s.mode && modes.indexOf(s.mode) !== -1)
                        && (s.type && types.indexOf(s.type) !== -1)
                        
                        && (s.ColStrength && !Number.isNaN(s.ColStrength) && s.ColStrength >= 0 && s.ColStrength <= 100)
                        ),
                        update_style_sheet;
                    if (is_valid) {
                        update_style_sheet = ( type !== s.type || !init);
                        init = true;
                        mode = s.mode;
                        type = s.type;
                        
                        
                        ColStrength = s.ColStrength;
                        if (update_style_sheet) {
                            setStyleSheetTarget();
                        }

                        updateFilter();
                    }
                    return is_valid;
                },
                "insertSVG" : function () {
                    style.setAttribute("media", "screen");
                    document.head.appendChild(style);
                    filter.setAttribute("id", 'ARIS_filter');
                    feColorMatrix.setAttribute("values", '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0');

                    filter.appendChild(feColorMatrix);
                    svg.appendChild(filter);
                    document.body.appendChild(svg);
                    return true;
                },
                "getSetup" : function () {
                    return {
                        "type": type,
                        "mode": mode,
                        "ColStrength": ColStrength,
                        "SimS": SimS,
                        "image": image
                    };
                }
            };
            ArisExt.storage.sync.get({
                type: 'protanomaly',
                mode: 'simulate',
                
                ColStrength: 100,
                SimS: 100
            }, function (items) {
                mode = items.mode;
                type = items.type;
                SimS = items.SimS;
                ColStrength = items.ColStrength;
                
            });
            return body;
        }());
    Controller = (function () {
        var body = {},
            ini = false;

        body = {
            "init" : function () {
                if (ini) {return true; }
                ini = Model.insertSVG();
                return ini;
            },
            "set" : function (setup) {
                if (body.init()) {
                    Model.setSetup(setup);
                }
            }

        };
        return body;
    }());
    SetBody = {
        "setSetup" : function (setup) {
            Controller.set(setup);
        },
        "getSetup" : function () {
            return Model.getSetup();
        }
    };
    return SetBody;
}());

ArisExt.runtime.onMessage.addListener(function (message) {
    'use strict';
    switch (message.action) {
    case "setSetup":
        if (message.setup) {
            ARIS.setSetup(message.setup);
        }
        break;
    case "getSetup":
        ArisExt.runtime.sendMessage(
            null,
            {
                "action": "currentSetup",
                "setup": ARIS.getSetup()
            }
        );
        break;
    }
});