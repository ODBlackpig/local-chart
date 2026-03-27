(function() {
	function clamp(value, min, max) {
		return Math.max(min, Math.min(max, value));
	}

	function isFiniteNumber(value) {
		return typeof value === "number" && isFinite(value);
	}

	function getSign(value) {
		if (value > 0) {
			return 1;
		}
		if (value < 0) {
			return -1;
		}
		return 0;
	}

	function getLevel(price, oversold, lowerKey, middleLine, upperKey, overbought) {
		if (
			!isFiniteNumber(price) ||
			!isFiniteNumber(oversold) ||
			!isFiniteNumber(lowerKey) ||
			!isFiniteNumber(middleLine) ||
			!isFiniteNumber(upperKey) ||
			!isFiniteNumber(overbought)
		) {
			return 0;
		}
		if (price > overbought) {
			return 3;
		}
		if (price > upperKey) {
			return 2;
		}
		if (price > middleLine) {
			return 1;
		}
		if (price > lowerKey) {
			return 0;
		}
		if (price > oversold) {
			return -1;
		}
		return -2;
	}

	function nearestRank(series, length, percentile) {
		var values = [];
		var i;
		for (i = 0; i < length; i += 1) {
			var value = series.get(i);
			if (isFiniteNumber(value)) {
				values.push(value);
			}
		}
		if (!values.length) {
			return NaN;
		}
		values.sort(function(a, b) {
			return a - b;
		});
		var rankIndex = Math.ceil((percentile / 100) * values.length) - 1;
		rankIndex = clamp(rankIndex, 0, values.length - 1);
		return values[rankIndex];
	}

	function getRiskBucket(risk) {
		if (!isFiniteNumber(risk)) {
			return 3;
		}
		if (risk < 0.125) {
			return 0;
		}
		if (risk < 0.25) {
			return 1;
		}
		if (risk < 0.375) {
			return 2;
		}
		if (risk < 0.5) {
			return 3;
		}
		if (risk < 0.625) {
			return 4;
		}
		if (risk < 0.75) {
			return 5;
		}
		if (risk < 0.875) {
			return 6;
		}
		return 7;
	}

	function getBarPaletteIndex(isUpBar, alphaValue) {
		var opacity = clamp(1 - alphaValue / 100, 0, 1);
		var bucket = clamp(Math.round(opacity * 4), 0, 4);
		return isUpBar ? bucket : 5 + bucket;
	}

	window.createASRVCIndicator = function(PineJS) {
		var Std = PineJS.Std;

		return {
			name: "ASRVC",
			metainfo: {
				_metainfoVersion: 51,
				id: "ASRVC@tv-basicstudies-1",
				description: "ASRVC",
				shortDescription: "ASRVC",
				isCustomIndicator: true,
				is_hidden_study: false,
				is_price_study: true,
				linkedToSeries: true,
				behind_chart: true,
				format: {
					type: "price",
					precision: 4
				},
				inputs: [
					{ id: "asr_length", name: "周期", type: "integer", defval: 100, min: 20, max: 5000 },
					{ id: "volatility_length", name: "波动", type: "integer", defval: 100, min: 50, max: 5000 },
					{ id: "fast_mode", name: "快速响应模式", type: "bool", defval: true },
					{ id: "band_multiplier", name: "带宽强度", type: "float", defval: 0.3, min: 0.1, max: 10, step: 0.1 },
					{ id: "band_transp", name: "区域透明度", type: "integer", defval: 92, min: 0, max: 100 },
					{ id: "candle_alpha_m", name: "K线颜色强度", type: "float", defval: 0.7, min: 0.1, max: 1, step: 0.1 },
					{ id: "extreme_mult", name: "极值倍数", type: "float", defval: 1.5, min: 0.1, max: 10, step: 0.1 },
					{ id: "percentile_lk", name: "历史回溯周期", type: "integer", defval: 500, min: 50, max: 5000 }
				],
				plots: [
					{ id: "middle_line", type: "line" },
					{ id: "middle_line_colorer", type: "colorer", target: "middle_line", palette: "risk_palette" },
					{ id: "upper_key", type: "line" },
					{ id: "lower_key", type: "line" },
					{ id: "upper_secondary", type: "line" },
					{ id: "lower_secondary", type: "line" },
					{ id: "upper_band_h", type: "line" },
					{ id: "upper_band_l", type: "line" },
					{ id: "lower_band_h", type: "line" },
					{ id: "lower_band_l", type: "line" },
					{ id: "overbought_line", type: "line" },
					{ id: "oversold_line", type: "line" },
					{ id: "risk_percent", type: "line" },
					{ id: "risk_percent_colorer", type: "colorer", target: "risk_percent", palette: "risk_palette" },
					{ id: "buy_dca", type: "shapes" },
					{ id: "sell_dca", type: "shapes" },
					{ id: "buy_all_in", type: "shapes" },
					{ id: "sell_all_in", type: "shapes" },
					{ id: "bar_colorer", type: "bar_colorer", palette: "bar_palette" },
					{ id: "risk_zone_colorer", type: "colorer", target: "risk_zone_fill", palette: "risk_palette" }
				],
				filledAreas: [
					{ id: "upper_band_fill", objAId: "upper_band_h", objBId: "upper_band_l", title: "主压带区域", type: "plot_plot" },
					{ id: "lower_band_fill", objAId: "lower_band_h", objBId: "lower_band_l", title: "主撑带区域", type: "plot_plot" },
					{ id: "risk_zone_fill", objAId: "upper_secondary", objBId: "lower_secondary", title: "风险区间背景", type: "plot_plot", palette: "risk_palette" }
				],
				palettes: {
					risk_palette: {
						colors: [
							{ name: "Risk 0" },
							{ name: "Risk 1" },
							{ name: "Risk 2" },
							{ name: "Risk 3" },
							{ name: "Risk 4" },
							{ name: "Risk 5" },
							{ name: "Risk 6" },
							{ name: "Risk 7" }
						],
						valToIndex: {
							0: 0,
							1: 1,
							2: 2,
							3: 3,
							4: 4,
							5: 5,
							6: 6,
							7: 7
						}
					},
					bar_palette: {
						colors: [
							{ name: "Up 0" },
							{ name: "Up 1" },
							{ name: "Up 2" },
							{ name: "Up 3" },
							{ name: "Up 4" },
							{ name: "Down 0" },
							{ name: "Down 1" },
							{ name: "Down 2" },
							{ name: "Down 3" },
							{ name: "Down 4" }
						],
						valToIndex: {
							0: 0,
							1: 1,
							2: 2,
							3: 3,
							4: 4,
							5: 5,
							6: 6,
							7: 7,
							8: 8,
							9: 9
						}
					}
				},
				styles: {
					middle_line: { title: "动态中轨", histogramBase: 0 },
					upper_key: { title: "主压(琥珀)", histogramBase: 0 },
					lower_key: { title: "主撑(皇家蓝)", histogramBase: 0 },
					upper_secondary: { title: "次压(黄)", histogramBase: 0 },
					lower_secondary: { title: "次撑(青)", histogramBase: 0 },
					upper_band_h: { title: "上带上界", isHidden: true, histogramBase: 0 },
					upper_band_l: { title: "上带下界", isHidden: true, histogramBase: 0 },
					lower_band_h: { title: "下带上界", isHidden: true, histogramBase: 0 },
					lower_band_l: { title: "下带下界", isHidden: true, histogramBase: 0 },
					overbought_line: { title: "超买线", histogramBase: 0 },
					oversold_line: { title: "超卖线", histogramBase: 0 },
					risk_percent: { title: "风险指数 (%)", histogramBase: 0 },
					buy_dca: { title: "大力定投买入点", text: "" },
					sell_dca: { title: "大力定投卖出点", text: "" },
					buy_all_in: { title: "梭哈买入信号", text: "梭" },
					sell_all_in: { title: "清仓离场信号", text: "清" }
				},
				defaults: {
					precision: 4,
					inputs: {
						asr_length: 100,
						volatility_length: 100,
						fast_mode: true,
						band_multiplier: 0.3,
						band_transp: 92,
						candle_alpha_m: 0.7,
						extreme_mult: 1.5,
						percentile_lk: 500
					},
					styles: {
						middle_line: { linestyle: 0, linewidth: 3, plottype: 2, trackPrice: false, transparency: 15, visible: true, color: "#FBC02D", display: 15 },
						upper_key: { linestyle: 0, linewidth: 2, plottype: 2, trackPrice: false, transparency: 0, visible: true, color: "#FB8C00", display: 15 },
						lower_key: { linestyle: 0, linewidth: 2, plottype: 2, trackPrice: false, transparency: 0, visible: true, color: "#2196F3", display: 15 },
						upper_secondary: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 40, visible: true, color: "#FBC02D", display: 15 },
						lower_secondary: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 40, visible: true, color: "#00BCD4", display: 15 },
						upper_band_h: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 100, visible: false, color: "#FFFFFF", display: 0 },
						upper_band_l: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 100, visible: false, color: "#FFFFFF", display: 0 },
						lower_band_h: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 100, visible: false, color: "#FFFFFF", display: 0 },
						lower_band_l: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 100, visible: false, color: "#FFFFFF", display: 0 },
						overbought_line: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 40, visible: true, color: "#B71C1C", display: 15 },
						oversold_line: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 40, visible: true, color: "#1B5E20", display: 15 },
						risk_percent: { linestyle: 0, linewidth: 1, plottype: 2, trackPrice: false, transparency: 0, visible: true, color: "#FBC02D", display: 2 },
						buy_dca: { visible: true, transparency: 0, color: "#2196F3", textColor: "#FFFFFF", plottype: "shape_circle", location: "BelowBar", display: 15 },
						sell_dca: { visible: true, transparency: 0, color: "#FB8C00", textColor: "#FFFFFF", plottype: "shape_circle", location: "AboveBar", display: 15 },
						buy_all_in: { visible: true, transparency: 0, color: "#1B5E20", textColor: "#ECEFF1", plottype: "shape_label_up", location: "BelowBar", display: 15 },
						sell_all_in: { visible: true, transparency: 0, color: "#B71C1C", textColor: "#ECEFF1", plottype: "shape_label_down", location: "AboveBar", display: 15 }
					},
					palettes: {
						risk_palette: {
							colors: [
								{ color: "#1B5E20", width: 1, style: 0 },
								{ color: "#388E3C", width: 1, style: 0 },
								{ color: "#81C784", width: 1, style: 0 },
								{ color: "#FBC02D", width: 1, style: 0 },
								{ color: "#FFB300", width: 1, style: 0 },
								{ color: "#EF5350", width: 1, style: 0 },
								{ color: "#D32F2F", width: 1, style: 0 },
								{ color: "#B71C1C", width: 1, style: 0 }
							]
						},
						bar_palette: {
							colors: [
								{ color: "rgba(129, 199, 132, 0.18)", width: 1, style: 0 },
								{ color: "rgba(129, 199, 132, 0.32)", width: 1, style: 0 },
								{ color: "rgba(129, 199, 132, 0.50)", width: 1, style: 0 },
								{ color: "rgba(129, 199, 132, 0.68)", width: 1, style: 0 },
								{ color: "rgba(129, 199, 132, 0.86)", width: 1, style: 0 },
								{ color: "rgba(239, 83, 80, 0.18)", width: 1, style: 0 },
								{ color: "rgba(239, 83, 80, 0.32)", width: 1, style: 0 },
								{ color: "rgba(239, 83, 80, 0.50)", width: 1, style: 0 },
								{ color: "rgba(239, 83, 80, 0.68)", width: 1, style: 0 },
								{ color: "rgba(239, 83, 80, 0.86)", width: 1, style: 0 }
							]
						}
					},
					filledAreasStyle: {
						upper_band_fill: { color: "#FB8C00", transparency: 92, visible: true },
						lower_band_fill: { color: "#2196F3", transparency: 92, visible: true },
						risk_zone_fill: {
							visible: true,
							color: "#000000",
							transparency: 75
						}
					}
				}
			},
			constructor: function() {
				this.init = function(context, inputCallback) {
					this._context = context;
					this._input = inputCallback;
					this._startTime = null;
					context.setMinimumAdditionalDepth(5000);
					if (typeof window.appendDebugLog === "function") {
						window.appendDebugLog("ASRVC.init called");
					}
				};

				this.main = function(context, inputCallback) {
					this._context = context;
					this._input = inputCallback;

					var asrLength = inputCallback(0);
					var volatilityLength = inputCallback(1);
					var fastMode = inputCallback(2);
					var bandMultiplier = inputCallback(3);
					var candleAlphaMultiplier = inputCallback(5);
					var extremeMult = inputCallback(6);
					var percentileLookback = inputCallback(7);

					try {
						var open = Std.open(context);
						var high = Std.high(context);
						var low = Std.low(context);
						var close = Std.close(context);
						var volume = Std.volume(context);
						var time = Std.time(context);

						if (!isFiniteNumber(this._startTime)) {
							this._startTime = time;
						}

						var highSeries = context.new_var(high);
						var lowSeries = context.new_var(low);
						var closeSeries = context.new_var(close);
						var volumeSeries = context.new_var(volume);

						var avgHigh = Std.sma(highSeries, asrLength, context);
						var avgLow = Std.sma(lowSeries, asrLength, context);
						var longAtr = Std.atr(volatilityLength, context);
						var longAtrSeries = context.new_var(longAtr);
						var atrMa = Std.sma(longAtrSeries, volatilityLength, context);
						var normalizedVolatility = longAtr / (atrMa + 1e-6);
						var normalizedVolatilitySeries = context.new_var(normalizedVolatility);
						var volatilityStd = Std.stdev(normalizedVolatilitySeries, volatilityLength, context);
						var volatilityMean = Math.max(Std.sma(normalizedVolatilitySeries, volatilityLength, context), 0.001);
						var volatilityRatio = volatilityStd / volatilityMean;
						var volatilityRatioSeries = context.new_var(volatilityRatio);
						var smoothedVolatility = Std.sma(volatilityRatioSeries, 50, context);

						var dynamicMultiplier = Math.max(1.6, Math.min(2.2 * (1 + smoothedVolatility * 0.4), 4.0));
						var priceLevel = Std.sma(closeSeries, asrLength, context);
						var baseChannelWidth = priceLevel * 0.0702 * dynamicMultiplier;

						var upperKey = Std.ema(context.new_var(avgHigh + baseChannelWidth * 0.65), fastMode ? 2 : 5, context);
						var lowerKey = Std.ema(context.new_var(avgLow - baseChannelWidth * 0.65), fastMode ? 2 : 5, context);
						var middleLine = Std.ema(context.new_var((upperKey + lowerKey) / 2), fastMode ? 1 : 3, context);
						var upperSecondary = Std.ema(context.new_var((upperKey + middleLine) / 2), fastMode ? 1 : 3, context);
						var lowerSecondary = Std.ema(context.new_var((lowerKey + middleLine) / 2), fastMode ? 1 : 3, context);

						var channelRange = upperKey - lowerKey;
						var extremeAtrSmooth = Std.ema(context.new_var(Std.atr(14, context)), 5, context);
						var maxUpperPierce = Std.highest(context.new_var(Math.max(high - upperKey, 0)), percentileLookback, context);
						var maxLowerPierce = Std.highest(context.new_var(Math.max(lowerKey - low, 0)), percentileLookback, context);
						var volatilityWeight = 1 + smoothedVolatility;
						var overboughtLine = Std.ema(
							context.new_var(
								upperKey + (channelRange * 0.25 * volatilityWeight + extremeAtrSmooth * 0.3 + maxUpperPierce * 0.18) * extremeMult
							),
							3,
							context
						);
						var oversoldLine = Std.ema(
							context.new_var(
								lowerKey - (channelRange * 0.25 * volatilityWeight + extremeAtrSmooth * 0.3 + maxLowerPierce * 0.18) * extremeMult
							),
							3,
							context
						);

						var overboughtSeries = context.new_var(overboughtLine);
						var oversoldSeries = context.new_var(oversoldLine);
						var upperKeySeries = context.new_var(upperKey);
						var lowerKeySeries = context.new_var(lowerKey);
						var middleLineSeries = context.new_var(middleLine);

						var currentLevel = getLevel(close, oversoldLine, lowerKey, middleLine, upperKey, overboughtLine);
						var pastLevel = getLevel(
							closeSeries.get(10),
							oversoldSeries.get(10),
							lowerKeySeries.get(10),
							middleLineSeries.get(10),
							upperKeySeries.get(10),
							overboughtSeries.get(10)
						);

						var dim1Score = 0.5;
						if (currentLevel > 0) {
							dim1Score = 0.5 + (Math.pow(2.5, currentLevel) - 1) / 29.25;
						} else if (currentLevel < 0) {
							dim1Score = 0.5 - (Math.pow(2.5, Math.abs(currentLevel)) - 1) / 29.25;
						}

						var crossCount10 = currentLevel - pastLevel;
						var dim2Score = 0.5;
						if (Math.abs(crossCount10) >= 2) {
							dim2Score = 0.5 + (crossCount10 / 2) * 0.5;
						}
						dim2Score = clamp(dim2Score, 0, 1);

						var yearsElapsed = (time - this._startTime) / 31536000000;
						var realPrice = close / Math.pow(1.08, yearsElapsed);
						var realPriceSeries = context.new_var(realPrice);
						var baseMaReal = Std.sma(realPriceSeries, 374, context);
						var realDeviation = realPrice - baseMaReal;
						var realDeviationSeries = context.new_var(realDeviation);
						var longZ = realDeviation / (Std.stdev(realDeviationSeries, 374, context) + 1e-6);
						var dim3Score = 1 / (1 + Math.exp(-0.6 * longZ));

						var combinedRisk = dim1Score * 0.15 + dim2Score * 0.20 + dim3Score * 0.65;
						var deviation = combinedRisk - 0.5;
						var powerStretched = 0.5 + getSign(deviation) * Math.pow(Math.abs(deviation) * 2, 0.8) * 0.75;
						var rawRisk = clamp(powerStretched, 0.01, 0.99);
						var averageNormalized = Std.ema(context.new_var(rawRisk), 5, context);
						var averageNormalizedSeries = context.new_var(averageNormalized);

						var prevAverageNormalized = averageNormalizedSeries.get(1);
						if (!isFiniteNumber(prevAverageNormalized)) {
							prevAverageNormalized = averageNormalized; // 安全回调，第一根K线防空值
						}

						var isAllInBuy = averageNormalized <= 0.05 && prevAverageNormalized > 0.05;
						var isAllInSell = averageNormalized >= 0.95 && prevAverageNormalized < 0.95;
						var isLowRiskBuy =
							(((averageNormalized < 0.15 && close < lowerKey) || (averageNormalized < 0.10 && close < lowerSecondary)) &&
								!isAllInBuy);
						var isLowRiskSell =
							(((averageNormalized > 0.85 && close > upperKey) || (averageNormalized > 0.90 && close > upperSecondary)) &&
								!isAllInSell);

						var shortAtrSmoothBand = Std.ema(context.new_var(Std.atr(14, context)), 5, context);
						var adaptiveBandWidth =
							(baseChannelWidth * 0.65 * volatilityWeight * 0.7 + shortAtrSmoothBand * 2.3) * bandMultiplier;
						var upperBandH = Std.ema(context.new_var(upperKey + adaptiveBandWidth), 2, context);
						var upperBandL = Std.ema(context.new_var(upperKey - adaptiveBandWidth), 2, context);
						var lowerBandH = Std.ema(context.new_var(lowerKey + adaptiveBandWidth), 2, context);
						var lowerBandL = Std.ema(context.new_var(lowerKey - adaptiveBandWidth), 2, context);

						var volumePercentile = nearestRank(volumeSeries, 200, 90);
						var volumeStrength = clamp(volume / ((isFiniteNumber(volumePercentile) ? volumePercentile : volume) + 1), 0, 1);
						var colorAlpha = Math.round((1 - volumeStrength * candleAlphaMultiplier) * 100);
						var barPaletteIndex = getBarPaletteIndex(close > open, colorAlpha);
						var riskBucket = getRiskBucket(averageNormalized);

						return [
							middleLine,
							riskBucket,
							upperKey,
							lowerKey,
							upperSecondary,
							lowerSecondary,
							upperBandH,
							upperBandL,
							lowerBandH,
							lowerBandL,
							overboughtLine,
							oversoldLine,
							averageNormalized * 100,
							riskBucket,
							isLowRiskBuy ? 1 : NaN,
							isLowRiskSell ? 1 : NaN,
							isAllInBuy ? 1 : NaN,
							isAllInSell ? 1 : NaN,
							barPaletteIndex,
							riskBucket
						];
					} catch (error) {
						if (typeof window.appendDebugLog === "function") {
							window.appendDebugLog("ASRVC.main error: " + String(error && error.message || error));
						}
						return [
							NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN,
							NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN
						];
					}
				};
			}
		};
	};
}());
