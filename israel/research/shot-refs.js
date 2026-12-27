// Which references open from the script (see/hear table), per shot. Used by israel/index.html.
// Key = the shot's uid in seehear.json (it does not change when shots are renumbered), or 'ch:<chapter id>' for the whole scene.
// Value = image ids from data.js. Only a link: the images and their texts live in the references store (data.js).
// An image shows only while it is chosen there (pinned, or listed in refs.js), same as on the location cards.
// A shot that is not listed here gets the references of the location cards whose "shots" include it.
window.SHOT_REFS = {
 "ch:0": ["S9-A01"],
 "0.2": [], "0.3": [], "0.4": [],
 "1.1": ["S1-A01", "S1-A02", "S1-A03", "S1-A04", "S1-A05", "S1-A06", "S1-A07", "S1-A08", "S1-A11", "S1-A12", "S1-A14", "S1-B01", "S1-B02"],
 "1.2": ["S1-A10", "S1-A09", "S1-B05", "S1-B06"],
 "1.3": ["S1-B05", "S1-B03", "S1-A13"],
 "1.5": ["S1-A09", "S1-A10", "S1-B04"],
 "1.6": ["S1-D01", "S1-D02", "S1-D03", "S1-D04", "S1-D05", "S1-D06"],
 "1.7": ["S1-D07", "S1-D08"],
 "2.1": ["S2-A07", "S2-A08"],
 "2.2": ["S2-C04", "S2-A12", "S2-B02", "S2-I01", "S2-I06"],
 "2.3": ["S2-B02"],
 "2.4": ["S2-B02", "S2-I04", "S2-I07", "S2-I02"],
 "2.5": ["S2-B02"],
 "2.6": ["S2-I04", "S2-I07"],
 "2.7": ["S2-C02", "S2-C04", "S2-C03", "S2-C05"],
 "2.j8": ["S2-K01", "S2-K02", "S2-K04", "S2-K05", "S2-K03"],
 "2.j9": ["S2-K03", "S2-K05"],
 "2.j10": ["S2-L01", "S2-L02", "S2-L03"],
 "2.j11": ["S2-M03", "S2-M04", "S2-M01", "S2-M02", "S2-L04"],
 "2.j12": ["S2-L04", "S2-M01"],
 "2.j13": ["S2-G03", "S2-G05", "S2-G07"],
 "מ2.j1": ["S2-N01", "S2-N02", "S2-N03", "S2-N05"],
 "מ2.j2": ["S2-N04", "S2-N06", "S2-N07"],
 "4.2": ["S4-A01"],
 "4.4": ["S4-A02"],
 "4.5": ["S4-A02"],
 "ch:5": ["S5-A03", "S5-A02", "S5-A04", "S5-A05", "S5-B01", "S5-B02"],
 "ch:7": ["S5-A06", "S5-A08", "S7-A01"],
 "ch:8": ["S5-A09", "S8-A05", "S8-A08", "S8-A09", "S8-A10"]
};
