/* ==========================================================================
   SeqAlign — pairwise alignment core
   Danny Muzata · https://danmuzata.github.io/tools/seqalign.html

   Needleman–Wunsch (global) and Smith–Waterman (local) with a linear gap
   cost. No DOM, no network: a pure function of its arguments, so it can be
   driven from a test harness as easily as from the page.

   Affine gaps are deliberately absent from this release. A linear cost that
   is honestly labelled is better than an affine one that has not been
   checked against a reference.
   ========================================================================== */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AlignTools = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Protein substitution matrices, generated from Biopython 1.86
     by scripts/gen_matrices.py. Stored as a flat object keyed 'XY' so a
     lookup is one property access and symmetry is explicit in the data. */
  var MATRICES = {
    BLOSUM62: {
      name: "BLOSUM62",
      alphabet: "ARNDCQEGHILKMFPSTWYVBZX*",
      s: {"AA":4,"AR":-1,"AN":-2,"AD":-2,"AC":0,"AQ":-1,"AE":-1,"AG":0,"AH":-2,"AI":-1,"AL":-1,"AK":-1,"AM":-1,"AF":-2,"AP":-1,"AS":1,"AT":0,"AW":-3,"AY":-2,"AV":0,"AB":-2,"AZ":-1,"AX":0,"A*":-4,"RA":-1,"RR":5,"RN":0,"RD":-2,"RC":-3,"RQ":1,"RE":0,"RG":-2,"RH":0,"RI":-3,"RL":-2,"RK":2,"RM":-1,"RF":-3,"RP":-2,"RS":-1,"RT":-1,"RW":-3,"RY":-2,"RV":-3,"RB":-1,"RZ":0,"RX":-1,"R*":-4,"NA":-2,"NR":0,"NN":6,"ND":1,"NC":-3,"NQ":0,"NE":0,"NG":0,"NH":1,"NI":-3,"NL":-3,"NK":0,"NM":-2,"NF":-3,"NP":-2,"NS":1,"NT":0,"NW":-4,"NY":-2,"NV":-3,"NB":3,"NZ":0,"NX":-1,"N*":-4,"DA":-2,"DR":-2,"DN":1,"DD":6,"DC":-3,"DQ":0,"DE":2,"DG":-1,"DH":-1,"DI":-3,"DL":-4,"DK":-1,"DM":-3,"DF":-3,"DP":-1,"DS":0,"DT":-1,"DW":-4,"DY":-3,"DV":-3,"DB":4,"DZ":1,"DX":-1,"D*":-4,"CA":0,"CR":-3,"CN":-3,"CD":-3,"CC":9,"CQ":-3,"CE":-4,"CG":-3,"CH":-3,"CI":-1,"CL":-1,"CK":-3,"CM":-1,"CF":-2,"CP":-3,"CS":-1,"CT":-1,"CW":-2,"CY":-2,"CV":-1,"CB":-3,"CZ":-3,"CX":-2,"C*":-4,"QA":-1,"QR":1,"QN":0,"QD":0,"QC":-3,"QQ":5,"QE":2,"QG":-2,"QH":0,"QI":-3,"QL":-2,"QK":1,"QM":0,"QF":-3,"QP":-1,"QS":0,"QT":-1,"QW":-2,"QY":-1,"QV":-2,"QB":0,"QZ":3,"QX":-1,"Q*":-4,"EA":-1,"ER":0,"EN":0,"ED":2,"EC":-4,"EQ":2,"EE":5,"EG":-2,"EH":0,"EI":-3,"EL":-3,"EK":1,"EM":-2,"EF":-3,"EP":-1,"ES":0,"ET":-1,"EW":-3,"EY":-2,"EV":-2,"EB":1,"EZ":4,"EX":-1,"E*":-4,"GA":0,"GR":-2,"GN":0,"GD":-1,"GC":-3,"GQ":-2,"GE":-2,"GG":6,"GH":-2,"GI":-4,"GL":-4,"GK":-2,"GM":-3,"GF":-3,"GP":-2,"GS":0,"GT":-2,"GW":-2,"GY":-3,"GV":-3,"GB":-1,"GZ":-2,"GX":-1,"G*":-4,"HA":-2,"HR":0,"HN":1,"HD":-1,"HC":-3,"HQ":0,"HE":0,"HG":-2,"HH":8,"HI":-3,"HL":-3,"HK":-1,"HM":-2,"HF":-1,"HP":-2,"HS":-1,"HT":-2,"HW":-2,"HY":2,"HV":-3,"HB":0,"HZ":0,"HX":-1,"H*":-4,"IA":-1,"IR":-3,"IN":-3,"ID":-3,"IC":-1,"IQ":-3,"IE":-3,"IG":-4,"IH":-3,"II":4,"IL":2,"IK":-3,"IM":1,"IF":0,"IP":-3,"IS":-2,"IT":-1,"IW":-3,"IY":-1,"IV":3,"IB":-3,"IZ":-3,"IX":-1,"I*":-4,"LA":-1,"LR":-2,"LN":-3,"LD":-4,"LC":-1,"LQ":-2,"LE":-3,"LG":-4,"LH":-3,"LI":2,"LL":4,"LK":-2,"LM":2,"LF":0,"LP":-3,"LS":-2,"LT":-1,"LW":-2,"LY":-1,"LV":1,"LB":-4,"LZ":-3,"LX":-1,"L*":-4,"KA":-1,"KR":2,"KN":0,"KD":-1,"KC":-3,"KQ":1,"KE":1,"KG":-2,"KH":-1,"KI":-3,"KL":-2,"KK":5,"KM":-1,"KF":-3,"KP":-1,"KS":0,"KT":-1,"KW":-3,"KY":-2,"KV":-2,"KB":0,"KZ":1,"KX":-1,"K*":-4,"MA":-1,"MR":-1,"MN":-2,"MD":-3,"MC":-1,"MQ":0,"ME":-2,"MG":-3,"MH":-2,"MI":1,"ML":2,"MK":-1,"MM":5,"MF":0,"MP":-2,"MS":-1,"MT":-1,"MW":-1,"MY":-1,"MV":1,"MB":-3,"MZ":-1,"MX":-1,"M*":-4,"FA":-2,"FR":-3,"FN":-3,"FD":-3,"FC":-2,"FQ":-3,"FE":-3,"FG":-3,"FH":-1,"FI":0,"FL":0,"FK":-3,"FM":0,"FF":6,"FP":-4,"FS":-2,"FT":-2,"FW":1,"FY":3,"FV":-1,"FB":-3,"FZ":-3,"FX":-1,"F*":-4,"PA":-1,"PR":-2,"PN":-2,"PD":-1,"PC":-3,"PQ":-1,"PE":-1,"PG":-2,"PH":-2,"PI":-3,"PL":-3,"PK":-1,"PM":-2,"PF":-4,"PP":7,"PS":-1,"PT":-1,"PW":-4,"PY":-3,"PV":-2,"PB":-2,"PZ":-1,"PX":-2,"P*":-4,"SA":1,"SR":-1,"SN":1,"SD":0,"SC":-1,"SQ":0,"SE":0,"SG":0,"SH":-1,"SI":-2,"SL":-2,"SK":0,"SM":-1,"SF":-2,"SP":-1,"SS":4,"ST":1,"SW":-3,"SY":-2,"SV":-2,"SB":0,"SZ":0,"SX":0,"S*":-4,"TA":0,"TR":-1,"TN":0,"TD":-1,"TC":-1,"TQ":-1,"TE":-1,"TG":-2,"TH":-2,"TI":-1,"TL":-1,"TK":-1,"TM":-1,"TF":-2,"TP":-1,"TS":1,"TT":5,"TW":-2,"TY":-2,"TV":0,"TB":-1,"TZ":-1,"TX":0,"T*":-4,"WA":-3,"WR":-3,"WN":-4,"WD":-4,"WC":-2,"WQ":-2,"WE":-3,"WG":-2,"WH":-2,"WI":-3,"WL":-2,"WK":-3,"WM":-1,"WF":1,"WP":-4,"WS":-3,"WT":-2,"WW":11,"WY":2,"WV":-3,"WB":-4,"WZ":-3,"WX":-2,"W*":-4,"YA":-2,"YR":-2,"YN":-2,"YD":-3,"YC":-2,"YQ":-1,"YE":-2,"YG":-3,"YH":2,"YI":-1,"YL":-1,"YK":-2,"YM":-1,"YF":3,"YP":-3,"YS":-2,"YT":-2,"YW":2,"YY":7,"YV":-1,"YB":-3,"YZ":-2,"YX":-1,"Y*":-4,"VA":0,"VR":-3,"VN":-3,"VD":-3,"VC":-1,"VQ":-2,"VE":-2,"VG":-3,"VH":-3,"VI":3,"VL":1,"VK":-2,"VM":1,"VF":-1,"VP":-2,"VS":-2,"VT":0,"VW":-3,"VY":-1,"VV":4,"VB":-3,"VZ":-2,"VX":-1,"V*":-4,"BA":-2,"BR":-1,"BN":3,"BD":4,"BC":-3,"BQ":0,"BE":1,"BG":-1,"BH":0,"BI":-3,"BL":-4,"BK":0,"BM":-3,"BF":-3,"BP":-2,"BS":0,"BT":-1,"BW":-4,"BY":-3,"BV":-3,"BB":4,"BZ":1,"BX":-1,"B*":-4,"ZA":-1,"ZR":0,"ZN":0,"ZD":1,"ZC":-3,"ZQ":3,"ZE":4,"ZG":-2,"ZH":0,"ZI":-3,"ZL":-3,"ZK":1,"ZM":-1,"ZF":-3,"ZP":-1,"ZS":0,"ZT":-1,"ZW":-3,"ZY":-2,"ZV":-2,"ZB":1,"ZZ":4,"ZX":-1,"Z*":-4,"XA":0,"XR":-1,"XN":-1,"XD":-1,"XC":-2,"XQ":-1,"XE":-1,"XG":-1,"XH":-1,"XI":-1,"XL":-1,"XK":-1,"XM":-1,"XF":-1,"XP":-2,"XS":0,"XT":0,"XW":-2,"XY":-1,"XV":-1,"XB":-1,"XZ":-1,"XX":-1,"X*":-4,"*A":-4,"*R":-4,"*N":-4,"*D":-4,"*C":-4,"*Q":-4,"*E":-4,"*G":-4,"*H":-4,"*I":-4,"*L":-4,"*K":-4,"*M":-4,"*F":-4,"*P":-4,"*S":-4,"*T":-4,"*W":-4,"*Y":-4,"*V":-4,"*B":-4,"*Z":-4,"*X":-4,"**":1}
    },
    BLOSUM45: {
      name: "BLOSUM45",
      alphabet: "ARNDCQEGHILKMFPSTWYVBZX*",
      s: {"AA":5,"AR":-2,"AN":-1,"AD":-2,"AC":-1,"AQ":-1,"AE":-1,"AG":0,"AH":-2,"AI":-1,"AL":-1,"AK":-1,"AM":-1,"AF":-2,"AP":-1,"AS":1,"AT":0,"AW":-2,"AY":-2,"AV":0,"AB":-1,"AZ":-1,"AX":0,"A*":-5,"RA":-2,"RR":7,"RN":0,"RD":-1,"RC":-3,"RQ":1,"RE":0,"RG":-2,"RH":0,"RI":-3,"RL":-2,"RK":3,"RM":-1,"RF":-2,"RP":-2,"RS":-1,"RT":-1,"RW":-2,"RY":-1,"RV":-2,"RB":-1,"RZ":0,"RX":-1,"R*":-5,"NA":-1,"NR":0,"NN":6,"ND":2,"NC":-2,"NQ":0,"NE":0,"NG":0,"NH":1,"NI":-2,"NL":-3,"NK":0,"NM":-2,"NF":-2,"NP":-2,"NS":1,"NT":0,"NW":-4,"NY":-2,"NV":-3,"NB":4,"NZ":0,"NX":-1,"N*":-5,"DA":-2,"DR":-1,"DN":2,"DD":7,"DC":-3,"DQ":0,"DE":2,"DG":-1,"DH":0,"DI":-4,"DL":-3,"DK":0,"DM":-3,"DF":-4,"DP":-1,"DS":0,"DT":-1,"DW":-4,"DY":-2,"DV":-3,"DB":5,"DZ":1,"DX":-1,"D*":-5,"CA":-1,"CR":-3,"CN":-2,"CD":-3,"CC":12,"CQ":-3,"CE":-3,"CG":-3,"CH":-3,"CI":-3,"CL":-2,"CK":-3,"CM":-2,"CF":-2,"CP":-4,"CS":-1,"CT":-1,"CW":-5,"CY":-3,"CV":-1,"CB":-2,"CZ":-3,"CX":-2,"C*":-5,"QA":-1,"QR":1,"QN":0,"QD":0,"QC":-3,"QQ":6,"QE":2,"QG":-2,"QH":1,"QI":-2,"QL":-2,"QK":1,"QM":0,"QF":-4,"QP":-1,"QS":0,"QT":-1,"QW":-2,"QY":-1,"QV":-3,"QB":0,"QZ":4,"QX":-1,"Q*":-5,"EA":-1,"ER":0,"EN":0,"ED":2,"EC":-3,"EQ":2,"EE":6,"EG":-2,"EH":0,"EI":-3,"EL":-2,"EK":1,"EM":-2,"EF":-3,"EP":0,"ES":0,"ET":-1,"EW":-3,"EY":-2,"EV":-3,"EB":1,"EZ":4,"EX":-1,"E*":-5,"GA":0,"GR":-2,"GN":0,"GD":-1,"GC":-3,"GQ":-2,"GE":-2,"GG":7,"GH":-2,"GI":-4,"GL":-3,"GK":-2,"GM":-2,"GF":-3,"GP":-2,"GS":0,"GT":-2,"GW":-2,"GY":-3,"GV":-3,"GB":-1,"GZ":-2,"GX":-1,"G*":-5,"HA":-2,"HR":0,"HN":1,"HD":0,"HC":-3,"HQ":1,"HE":0,"HG":-2,"HH":10,"HI":-3,"HL":-2,"HK":-1,"HM":0,"HF":-2,"HP":-2,"HS":-1,"HT":-2,"HW":-3,"HY":2,"HV":-3,"HB":0,"HZ":0,"HX":-1,"H*":-5,"IA":-1,"IR":-3,"IN":-2,"ID":-4,"IC":-3,"IQ":-2,"IE":-3,"IG":-4,"IH":-3,"II":5,"IL":2,"IK":-3,"IM":2,"IF":0,"IP":-2,"IS":-2,"IT":-1,"IW":-2,"IY":0,"IV":3,"IB":-3,"IZ":-3,"IX":-1,"I*":-5,"LA":-1,"LR":-2,"LN":-3,"LD":-3,"LC":-2,"LQ":-2,"LE":-2,"LG":-3,"LH":-2,"LI":2,"LL":5,"LK":-3,"LM":2,"LF":1,"LP":-3,"LS":-3,"LT":-1,"LW":-2,"LY":0,"LV":1,"LB":-3,"LZ":-2,"LX":-1,"L*":-5,"KA":-1,"KR":3,"KN":0,"KD":0,"KC":-3,"KQ":1,"KE":1,"KG":-2,"KH":-1,"KI":-3,"KL":-3,"KK":5,"KM":-1,"KF":-3,"KP":-1,"KS":-1,"KT":-1,"KW":-2,"KY":-1,"KV":-2,"KB":0,"KZ":1,"KX":-1,"K*":-5,"MA":-1,"MR":-1,"MN":-2,"MD":-3,"MC":-2,"MQ":0,"ME":-2,"MG":-2,"MH":0,"MI":2,"ML":2,"MK":-1,"MM":6,"MF":0,"MP":-2,"MS":-2,"MT":-1,"MW":-2,"MY":0,"MV":1,"MB":-2,"MZ":-1,"MX":-1,"M*":-5,"FA":-2,"FR":-2,"FN":-2,"FD":-4,"FC":-2,"FQ":-4,"FE":-3,"FG":-3,"FH":-2,"FI":0,"FL":1,"FK":-3,"FM":0,"FF":8,"FP":-3,"FS":-2,"FT":-1,"FW":1,"FY":3,"FV":0,"FB":-3,"FZ":-3,"FX":-1,"F*":-5,"PA":-1,"PR":-2,"PN":-2,"PD":-1,"PC":-4,"PQ":-1,"PE":0,"PG":-2,"PH":-2,"PI":-2,"PL":-3,"PK":-1,"PM":-2,"PF":-3,"PP":9,"PS":-1,"PT":-1,"PW":-3,"PY":-3,"PV":-3,"PB":-2,"PZ":-1,"PX":-1,"P*":-5,"SA":1,"SR":-1,"SN":1,"SD":0,"SC":-1,"SQ":0,"SE":0,"SG":0,"SH":-1,"SI":-2,"SL":-3,"SK":-1,"SM":-2,"SF":-2,"SP":-1,"SS":4,"ST":2,"SW":-4,"SY":-2,"SV":-1,"SB":0,"SZ":0,"SX":0,"S*":-5,"TA":0,"TR":-1,"TN":0,"TD":-1,"TC":-1,"TQ":-1,"TE":-1,"TG":-2,"TH":-2,"TI":-1,"TL":-1,"TK":-1,"TM":-1,"TF":-1,"TP":-1,"TS":2,"TT":5,"TW":-3,"TY":-1,"TV":0,"TB":0,"TZ":-1,"TX":0,"T*":-5,"WA":-2,"WR":-2,"WN":-4,"WD":-4,"WC":-5,"WQ":-2,"WE":-3,"WG":-2,"WH":-3,"WI":-2,"WL":-2,"WK":-2,"WM":-2,"WF":1,"WP":-3,"WS":-4,"WT":-3,"WW":15,"WY":3,"WV":-3,"WB":-4,"WZ":-2,"WX":-2,"W*":-5,"YA":-2,"YR":-1,"YN":-2,"YD":-2,"YC":-3,"YQ":-1,"YE":-2,"YG":-3,"YH":2,"YI":0,"YL":0,"YK":-1,"YM":0,"YF":3,"YP":-3,"YS":-2,"YT":-1,"YW":3,"YY":8,"YV":-1,"YB":-2,"YZ":-2,"YX":-1,"Y*":-5,"VA":0,"VR":-2,"VN":-3,"VD":-3,"VC":-1,"VQ":-3,"VE":-3,"VG":-3,"VH":-3,"VI":3,"VL":1,"VK":-2,"VM":1,"VF":0,"VP":-3,"VS":-1,"VT":0,"VW":-3,"VY":-1,"VV":5,"VB":-3,"VZ":-3,"VX":-1,"V*":-5,"BA":-1,"BR":-1,"BN":4,"BD":5,"BC":-2,"BQ":0,"BE":1,"BG":-1,"BH":0,"BI":-3,"BL":-3,"BK":0,"BM":-2,"BF":-3,"BP":-2,"BS":0,"BT":0,"BW":-4,"BY":-2,"BV":-3,"BB":4,"BZ":2,"BX":-1,"B*":-5,"ZA":-1,"ZR":0,"ZN":0,"ZD":1,"ZC":-3,"ZQ":4,"ZE":4,"ZG":-2,"ZH":0,"ZI":-3,"ZL":-2,"ZK":1,"ZM":-1,"ZF":-3,"ZP":-1,"ZS":0,"ZT":-1,"ZW":-2,"ZY":-2,"ZV":-3,"ZB":2,"ZZ":4,"ZX":-1,"Z*":-5,"XA":0,"XR":-1,"XN":-1,"XD":-1,"XC":-2,"XQ":-1,"XE":-1,"XG":-1,"XH":-1,"XI":-1,"XL":-1,"XK":-1,"XM":-1,"XF":-1,"XP":-1,"XS":0,"XT":0,"XW":-2,"XY":-1,"XV":-1,"XB":-1,"XZ":-1,"XX":-1,"X*":-5,"*A":-5,"*R":-5,"*N":-5,"*D":-5,"*C":-5,"*Q":-5,"*E":-5,"*G":-5,"*H":-5,"*I":-5,"*L":-5,"*K":-5,"*M":-5,"*F":-5,"*P":-5,"*S":-5,"*T":-5,"*W":-5,"*Y":-5,"*V":-5,"*B":-5,"*Z":-5,"*X":-5,"**":1}
    },
    BLOSUM80: {
      name: "BLOSUM80",
      alphabet: "ARNDCQEGHILKMFPSTWYVBZX*",
      s: {"AA":7,"AR":-3,"AN":-3,"AD":-3,"AC":-1,"AQ":-2,"AE":-2,"AG":0,"AH":-3,"AI":-3,"AL":-3,"AK":-1,"AM":-2,"AF":-4,"AP":-1,"AS":2,"AT":0,"AW":-5,"AY":-4,"AV":-1,"AB":-3,"AZ":-2,"AX":-1,"A*":-8,"RA":-3,"RR":9,"RN":-1,"RD":-3,"RC":-6,"RQ":1,"RE":-1,"RG":-4,"RH":0,"RI":-5,"RL":-4,"RK":3,"RM":-3,"RF":-5,"RP":-3,"RS":-2,"RT":-2,"RW":-5,"RY":-4,"RV":-4,"RB":-2,"RZ":0,"RX":-2,"R*":-8,"NA":-3,"NR":-1,"NN":9,"ND":2,"NC":-5,"NQ":0,"NE":-1,"NG":-1,"NH":1,"NI":-6,"NL":-6,"NK":0,"NM":-4,"NF":-6,"NP":-4,"NS":1,"NT":0,"NW":-7,"NY":-4,"NV":-5,"NB":5,"NZ":-1,"NX":-2,"N*":-8,"DA":-3,"DR":-3,"DN":2,"DD":10,"DC":-7,"DQ":-1,"DE":2,"DG":-3,"DH":-2,"DI":-7,"DL":-7,"DK":-2,"DM":-6,"DF":-6,"DP":-3,"DS":-1,"DT":-2,"DW":-8,"DY":-6,"DV":-6,"DB":6,"DZ":1,"DX":-3,"D*":-8,"CA":-1,"CR":-6,"CN":-5,"CD":-7,"CC":13,"CQ":-5,"CE":-7,"CG":-6,"CH":-7,"CI":-2,"CL":-3,"CK":-6,"CM":-3,"CF":-4,"CP":-6,"CS":-2,"CT":-2,"CW":-5,"CY":-5,"CV":-2,"CB":-6,"CZ":-7,"CX":-4,"C*":-8,"QA":-2,"QR":1,"QN":0,"QD":-1,"QC":-5,"QQ":9,"QE":3,"QG":-4,"QH":1,"QI":-5,"QL":-4,"QK":2,"QM":-1,"QF":-5,"QP":-3,"QS":-1,"QT":-1,"QW":-4,"QY":-3,"QV":-4,"QB":-1,"QZ":5,"QX":-2,"Q*":-8,"EA":-2,"ER":-1,"EN":-1,"ED":2,"EC":-7,"EQ":3,"EE":8,"EG":-4,"EH":0,"EI":-6,"EL":-6,"EK":1,"EM":-4,"EF":-6,"EP":-2,"ES":-1,"ET":-2,"EW":-6,"EY":-5,"EV":-4,"EB":1,"EZ":6,"EX":-2,"E*":-8,"GA":0,"GR":-4,"GN":-1,"GD":-3,"GC":-6,"GQ":-4,"GE":-4,"GG":9,"GH":-4,"GI":-7,"GL":-7,"GK":-3,"GM":-5,"GF":-6,"GP":-5,"GS":-1,"GT":-3,"GW":-6,"GY":-6,"GV":-6,"GB":-2,"GZ":-4,"GX":-3,"G*":-8,"HA":-3,"HR":0,"HN":1,"HD":-2,"HC":-7,"HQ":1,"HE":0,"HG":-4,"HH":12,"HI":-6,"HL":-5,"HK":-1,"HM":-4,"HF":-2,"HP":-4,"HS":-2,"HT":-3,"HW":-4,"HY":3,"HV":-5,"HB":-1,"HZ":0,"HX":-2,"H*":-8,"IA":-3,"IR":-5,"IN":-6,"ID":-7,"IC":-2,"IQ":-5,"IE":-6,"IG":-7,"IH":-6,"II":7,"IL":2,"IK":-5,"IM":2,"IF":-1,"IP":-5,"IS":-4,"IT":-2,"IW":-5,"IY":-3,"IV":4,"IB":-6,"IZ":-6,"IX":-2,"I*":-8,"LA":-3,"LR":-4,"LN":-6,"LD":-7,"LC":-3,"LQ":-4,"LE":-6,"LG":-7,"LH":-5,"LI":2,"LL":6,"LK":-4,"LM":3,"LF":0,"LP":-5,"LS":-4,"LT":-3,"LW":-4,"LY":-2,"LV":1,"LB":-7,"LZ":-5,"LX":-2,"L*":-8,"KA":-1,"KR":3,"KN":0,"KD":-2,"KC":-6,"KQ":2,"KE":1,"KG":-3,"KH":-1,"KI":-5,"KL":-4,"KK":8,"KM":-3,"KF":-5,"KP":-2,"KS":-1,"KT":-1,"KW":-6,"KY":-4,"KV":-4,"KB":-1,"KZ":1,"KX":-2,"K*":-8,"MA":-2,"MR":-3,"MN":-4,"MD":-6,"MC":-3,"MQ":-1,"ME":-4,"MG":-5,"MH":-4,"MI":2,"ML":3,"MK":-3,"MM":9,"MF":0,"MP":-4,"MS":-3,"MT":-1,"MW":-3,"MY":-3,"MV":1,"MB":-5,"MZ":-3,"MX":-2,"M*":-8,"FA":-4,"FR":-5,"FN":-6,"FD":-6,"FC":-4,"FQ":-5,"FE":-6,"FG":-6,"FH":-2,"FI":-1,"FL":0,"FK":-5,"FM":0,"FF":10,"FP":-6,"FS":-4,"FT":-4,"FW":0,"FY":4,"FV":-2,"FB":-6,"FZ":-6,"FX":-3,"F*":-8,"PA":-1,"PR":-3,"PN":-4,"PD":-3,"PC":-6,"PQ":-3,"PE":-2,"PG":-5,"PH":-4,"PI":-5,"PL":-5,"PK":-2,"PM":-4,"PF":-6,"PP":12,"PS":-2,"PT":-3,"PW":-7,"PY":-6,"PV":-4,"PB":-4,"PZ":-2,"PX":-3,"P*":-8,"SA":2,"SR":-2,"SN":1,"SD":-1,"SC":-2,"SQ":-1,"SE":-1,"SG":-1,"SH":-2,"SI":-4,"SL":-4,"SK":-1,"SM":-3,"SF":-4,"SP":-2,"SS":7,"ST":2,"SW":-6,"SY":-3,"SV":-3,"SB":0,"SZ":-1,"SX":-1,"S*":-8,"TA":0,"TR":-2,"TN":0,"TD":-2,"TC":-2,"TQ":-1,"TE":-2,"TG":-3,"TH":-3,"TI":-2,"TL":-3,"TK":-1,"TM":-1,"TF":-4,"TP":-3,"TS":2,"TT":8,"TW":-5,"TY":-3,"TV":0,"TB":-1,"TZ":-2,"TX":-1,"T*":-8,"WA":-5,"WR":-5,"WN":-7,"WD":-8,"WC":-5,"WQ":-4,"WE":-6,"WG":-6,"WH":-4,"WI":-5,"WL":-4,"WK":-6,"WM":-3,"WF":0,"WP":-7,"WS":-6,"WT":-5,"WW":16,"WY":3,"WV":-5,"WB":-8,"WZ":-5,"WX":-5,"W*":-8,"YA":-4,"YR":-4,"YN":-4,"YD":-6,"YC":-5,"YQ":-3,"YE":-5,"YG":-6,"YH":3,"YI":-3,"YL":-2,"YK":-4,"YM":-3,"YF":4,"YP":-6,"YS":-3,"YT":-3,"YW":3,"YY":11,"YV":-3,"YB":-5,"YZ":-4,"YX":-3,"Y*":-8,"VA":-1,"VR":-4,"VN":-5,"VD":-6,"VC":-2,"VQ":-4,"VE":-4,"VG":-6,"VH":-5,"VI":4,"VL":1,"VK":-4,"VM":1,"VF":-2,"VP":-4,"VS":-3,"VT":0,"VW":-5,"VY":-3,"VV":7,"VB":-6,"VZ":-4,"VX":-2,"V*":-8,"BA":-3,"BR":-2,"BN":5,"BD":6,"BC":-6,"BQ":-1,"BE":1,"BG":-2,"BH":-1,"BI":-6,"BL":-7,"BK":-1,"BM":-5,"BF":-6,"BP":-4,"BS":0,"BT":-1,"BW":-8,"BY":-5,"BV":-6,"BB":6,"BZ":0,"BX":-3,"B*":-8,"ZA":-2,"ZR":0,"ZN":-1,"ZD":1,"ZC":-7,"ZQ":5,"ZE":6,"ZG":-4,"ZH":0,"ZI":-6,"ZL":-5,"ZK":1,"ZM":-3,"ZF":-6,"ZP":-2,"ZS":-1,"ZT":-2,"ZW":-5,"ZY":-4,"ZV":-4,"ZB":0,"ZZ":6,"ZX":-1,"Z*":-8,"XA":-1,"XR":-2,"XN":-2,"XD":-3,"XC":-4,"XQ":-2,"XE":-2,"XG":-3,"XH":-2,"XI":-2,"XL":-2,"XK":-2,"XM":-2,"XF":-3,"XP":-3,"XS":-1,"XT":-1,"XW":-5,"XY":-3,"XV":-2,"XB":-3,"XZ":-1,"XX":-2,"X*":-8,"*A":-8,"*R":-8,"*N":-8,"*D":-8,"*C":-8,"*Q":-8,"*E":-8,"*G":-8,"*H":-8,"*I":-8,"*L":-8,"*K":-8,"*M":-8,"*F":-8,"*P":-8,"*S":-8,"*T":-8,"*W":-8,"*Y":-8,"*V":-8,"*B":-8,"*Z":-8,"*X":-8,"**":1}
    },
    PAM250: {
      name: "PAM250",
      alphabet: "ARNDCQEGHILKMFPSTWYVBZX*",
      s: {"AA":2,"AR":-2,"AN":0,"AD":0,"AC":-2,"AQ":0,"AE":0,"AG":1,"AH":-1,"AI":-1,"AL":-2,"AK":-1,"AM":-1,"AF":-3,"AP":1,"AS":1,"AT":1,"AW":-6,"AY":-3,"AV":0,"AB":0,"AZ":0,"AX":0,"A*":-8,"RA":-2,"RR":6,"RN":0,"RD":-1,"RC":-4,"RQ":1,"RE":-1,"RG":-3,"RH":2,"RI":-2,"RL":-3,"RK":3,"RM":0,"RF":-4,"RP":0,"RS":0,"RT":-1,"RW":2,"RY":-4,"RV":-2,"RB":-1,"RZ":0,"RX":-1,"R*":-8,"NA":0,"NR":0,"NN":2,"ND":2,"NC":-4,"NQ":1,"NE":1,"NG":0,"NH":2,"NI":-2,"NL":-3,"NK":1,"NM":-2,"NF":-3,"NP":0,"NS":1,"NT":0,"NW":-4,"NY":-2,"NV":-2,"NB":2,"NZ":1,"NX":0,"N*":-8,"DA":0,"DR":-1,"DN":2,"DD":4,"DC":-5,"DQ":2,"DE":3,"DG":1,"DH":1,"DI":-2,"DL":-4,"DK":0,"DM":-3,"DF":-6,"DP":-1,"DS":0,"DT":0,"DW":-7,"DY":-4,"DV":-2,"DB":3,"DZ":3,"DX":-1,"D*":-8,"CA":-2,"CR":-4,"CN":-4,"CD":-5,"CC":12,"CQ":-5,"CE":-5,"CG":-3,"CH":-3,"CI":-2,"CL":-6,"CK":-5,"CM":-5,"CF":-4,"CP":-3,"CS":0,"CT":-2,"CW":-8,"CY":0,"CV":-2,"CB":-4,"CZ":-5,"CX":-3,"C*":-8,"QA":0,"QR":1,"QN":1,"QD":2,"QC":-5,"QQ":4,"QE":2,"QG":-1,"QH":3,"QI":-2,"QL":-2,"QK":1,"QM":-1,"QF":-5,"QP":0,"QS":-1,"QT":-1,"QW":-5,"QY":-4,"QV":-2,"QB":1,"QZ":3,"QX":-1,"Q*":-8,"EA":0,"ER":-1,"EN":1,"ED":3,"EC":-5,"EQ":2,"EE":4,"EG":0,"EH":1,"EI":-2,"EL":-3,"EK":0,"EM":-2,"EF":-5,"EP":-1,"ES":0,"ET":0,"EW":-7,"EY":-4,"EV":-2,"EB":3,"EZ":3,"EX":-1,"E*":-8,"GA":1,"GR":-3,"GN":0,"GD":1,"GC":-3,"GQ":-1,"GE":0,"GG":5,"GH":-2,"GI":-3,"GL":-4,"GK":-2,"GM":-3,"GF":-5,"GP":0,"GS":1,"GT":0,"GW":-7,"GY":-5,"GV":-1,"GB":0,"GZ":0,"GX":-1,"G*":-8,"HA":-1,"HR":2,"HN":2,"HD":1,"HC":-3,"HQ":3,"HE":1,"HG":-2,"HH":6,"HI":-2,"HL":-2,"HK":0,"HM":-2,"HF":-2,"HP":0,"HS":-1,"HT":-1,"HW":-3,"HY":0,"HV":-2,"HB":1,"HZ":2,"HX":-1,"H*":-8,"IA":-1,"IR":-2,"IN":-2,"ID":-2,"IC":-2,"IQ":-2,"IE":-2,"IG":-3,"IH":-2,"II":5,"IL":2,"IK":-2,"IM":2,"IF":1,"IP":-2,"IS":-1,"IT":0,"IW":-5,"IY":-1,"IV":4,"IB":-2,"IZ":-2,"IX":-1,"I*":-8,"LA":-2,"LR":-3,"LN":-3,"LD":-4,"LC":-6,"LQ":-2,"LE":-3,"LG":-4,"LH":-2,"LI":2,"LL":6,"LK":-3,"LM":4,"LF":2,"LP":-3,"LS":-3,"LT":-2,"LW":-2,"LY":-1,"LV":2,"LB":-3,"LZ":-3,"LX":-1,"L*":-8,"KA":-1,"KR":3,"KN":1,"KD":0,"KC":-5,"KQ":1,"KE":0,"KG":-2,"KH":0,"KI":-2,"KL":-3,"KK":5,"KM":0,"KF":-5,"KP":-1,"KS":0,"KT":0,"KW":-3,"KY":-4,"KV":-2,"KB":1,"KZ":0,"KX":-1,"K*":-8,"MA":-1,"MR":0,"MN":-2,"MD":-3,"MC":-5,"MQ":-1,"ME":-2,"MG":-3,"MH":-2,"MI":2,"ML":4,"MK":0,"MM":6,"MF":0,"MP":-2,"MS":-2,"MT":-1,"MW":-4,"MY":-2,"MV":2,"MB":-2,"MZ":-2,"MX":-1,"M*":-8,"FA":-3,"FR":-4,"FN":-3,"FD":-6,"FC":-4,"FQ":-5,"FE":-5,"FG":-5,"FH":-2,"FI":1,"FL":2,"FK":-5,"FM":0,"FF":9,"FP":-5,"FS":-3,"FT":-3,"FW":0,"FY":7,"FV":-1,"FB":-4,"FZ":-5,"FX":-2,"F*":-8,"PA":1,"PR":0,"PN":0,"PD":-1,"PC":-3,"PQ":0,"PE":-1,"PG":0,"PH":0,"PI":-2,"PL":-3,"PK":-1,"PM":-2,"PF":-5,"PP":6,"PS":1,"PT":0,"PW":-6,"PY":-5,"PV":-1,"PB":-1,"PZ":0,"PX":-1,"P*":-8,"SA":1,"SR":0,"SN":1,"SD":0,"SC":0,"SQ":-1,"SE":0,"SG":1,"SH":-1,"SI":-1,"SL":-3,"SK":0,"SM":-2,"SF":-3,"SP":1,"SS":2,"ST":1,"SW":-2,"SY":-3,"SV":-1,"SB":0,"SZ":0,"SX":0,"S*":-8,"TA":1,"TR":-1,"TN":0,"TD":0,"TC":-2,"TQ":-1,"TE":0,"TG":0,"TH":-1,"TI":0,"TL":-2,"TK":0,"TM":-1,"TF":-3,"TP":0,"TS":1,"TT":3,"TW":-5,"TY":-3,"TV":0,"TB":0,"TZ":-1,"TX":0,"T*":-8,"WA":-6,"WR":2,"WN":-4,"WD":-7,"WC":-8,"WQ":-5,"WE":-7,"WG":-7,"WH":-3,"WI":-5,"WL":-2,"WK":-3,"WM":-4,"WF":0,"WP":-6,"WS":-2,"WT":-5,"WW":17,"WY":0,"WV":-6,"WB":-5,"WZ":-6,"WX":-4,"W*":-8,"YA":-3,"YR":-4,"YN":-2,"YD":-4,"YC":0,"YQ":-4,"YE":-4,"YG":-5,"YH":0,"YI":-1,"YL":-1,"YK":-4,"YM":-2,"YF":7,"YP":-5,"YS":-3,"YT":-3,"YW":0,"YY":10,"YV":-2,"YB":-3,"YZ":-4,"YX":-2,"Y*":-8,"VA":0,"VR":-2,"VN":-2,"VD":-2,"VC":-2,"VQ":-2,"VE":-2,"VG":-1,"VH":-2,"VI":4,"VL":2,"VK":-2,"VM":2,"VF":-1,"VP":-1,"VS":-1,"VT":0,"VW":-6,"VY":-2,"VV":4,"VB":-2,"VZ":-2,"VX":-1,"V*":-8,"BA":0,"BR":-1,"BN":2,"BD":3,"BC":-4,"BQ":1,"BE":3,"BG":0,"BH":1,"BI":-2,"BL":-3,"BK":1,"BM":-2,"BF":-4,"BP":-1,"BS":0,"BT":0,"BW":-5,"BY":-3,"BV":-2,"BB":3,"BZ":2,"BX":-1,"B*":-8,"ZA":0,"ZR":0,"ZN":1,"ZD":3,"ZC":-5,"ZQ":3,"ZE":3,"ZG":0,"ZH":2,"ZI":-2,"ZL":-3,"ZK":0,"ZM":-2,"ZF":-5,"ZP":0,"ZS":0,"ZT":-1,"ZW":-6,"ZY":-4,"ZV":-2,"ZB":2,"ZZ":3,"ZX":-1,"Z*":-8,"XA":0,"XR":-1,"XN":0,"XD":-1,"XC":-3,"XQ":-1,"XE":-1,"XG":-1,"XH":-1,"XI":-1,"XL":-1,"XK":-1,"XM":-1,"XF":-2,"XP":-1,"XS":0,"XT":0,"XW":-4,"XY":-2,"XV":-1,"XB":-1,"XZ":-1,"XX":-1,"X*":-8,"*A":-8,"*R":-8,"*N":-8,"*D":-8,"*C":-8,"*Q":-8,"*E":-8,"*G":-8,"*H":-8,"*I":-8,"*L":-8,"*K":-8,"*M":-8,"*F":-8,"*P":-8,"*S":-8,"*T":-8,"*W":-8,"*Y":-8,"*V":-8,"*B":-8,"*Z":-8,"*X":-8,"**":1}
    }
  };

  /* The quadratic table is the limit on what a browser tab can do. Two
     2000-residue sequences is 4 million cells, which is already a visible
     pause; past the cap the job is refused rather than freezing the page. */
  var MAX_CELLS = 2000000;

  var GAP = "-";

  function clean(seq, type) {
    var s = String(seq || "").toUpperCase().replace(/[^A-Z*]/g, "");
    if (type === "nucleotide") return s.replace(/U/g, "T");
    return s;
  }

  /* Parse one or two FASTA records, or a bare sequence. */
  function parseTwo(text) {
    var recs = [], cur = null;
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var t = line.trim();
      if (t.charAt(0) === ">" || t.charAt(0) === ";") {
        cur = { header: t.slice(1).trim(), body: [] };
        recs.push(cur);
      } else {
        if (!cur) { cur = { header: "", body: [] }; recs.push(cur); }
        cur.body.push(line);
      }
    });
    return recs
      .filter(function (r) { return /\S/.test(r.body.join("")); })
      .map(function (r) { return { header: r.header, sequence: r.body.join("") }; });
  }

  function scorerFor(opts) {
    var type = opts.type === "protein" ? "protein" : "nucleotide";
    if (type === "protein" && opts.matrix && MATRICES[opts.matrix]) {
      var M = MATRICES[opts.matrix].s;
      var fallback = opts.mismatch;
      return function (a, b) {
        var v = M[a + b];
        if (v === undefined) v = M[b + a];
        // a residue the matrix does not carry falls back to match/mismatch
        return v === undefined ? (a === b ? opts.match : fallback) : v;
      };
    }
    return function (a, b) { return a === b ? opts.match : opts.mismatch; };
  }

  /* Needleman-Wunsch and Smith-Waterman share a table; the differences are
     whether negative scores are floored at zero, where the traceback starts
     and where it stops.

     Tie-breaking is fixed and documented: on equal scores the traceback
     prefers a diagonal step, then a gap in the second sequence (up), then a
     gap in the first (left). That makes the output deterministic, and it is
     why only one of several equally optimal alignments is shown. */
  function align(seqA, seqB, options) {
    var opts = options || {};
    var type = opts.type === "protein" ? "protein" : "nucleotide";
    var mode = opts.mode === "local" ? "local" : "global";
    var match = typeof opts.match === "number" ? opts.match : (type === "protein" ? 1 : 2);
    var mismatch = typeof opts.mismatch === "number" ? opts.mismatch : (type === "protein" ? -1 : -3);
    var gap = typeof opts.gap === "number" ? opts.gap : -5;
    var matrix = type === "protein" ? (opts.matrix || null) : null;

    var A = clean(seqA, type), B = clean(seqB, type);
    var n = A.length, m = B.length;

    if (!n || !m) {
      return { ok: false, reason: "empty",
               message: "Both sequences need at least one residue." };
    }
    if ((n + 1) * (m + 1) > MAX_CELLS) {
      return { ok: false, reason: "too-large",
               message: "This pair needs " + ((n + 1) * (m + 1)).toLocaleString("en-US") +
                 " dynamic-programming cells, over the " + MAX_CELLS.toLocaleString("en-US") +
                 " limit for an in-browser alignment. Align shorter regions, or use a " +
                 "command-line tool for sequences this size.",
               cells: (n + 1) * (m + 1), maxCells: MAX_CELLS };
    }

    var sc = scorerFor({ type: type, matrix: matrix, match: match, mismatch: mismatch });
    var local = mode === "local";

    // one row at a time is enough for the scores, but the traceback needs
    // the directions, so those are kept as a compact byte per cell
    var width = m + 1;
    var dir = new Uint8Array((n + 1) * width);   // 0 stop, 1 diag, 2 up, 3 left
    var prev = new Float64Array(width);
    var curr = new Float64Array(width);

    var best = local ? 0 : -Infinity, bestI = 0, bestJ = 0;

    for (var j = 0; j <= m; j++) {
      prev[j] = local ? 0 : j * gap;
      dir[j] = local ? 0 : (j === 0 ? 0 : 3);
    }
    for (var i = 1; i <= n; i++) {
      curr[0] = local ? 0 : i * gap;
      dir[i * width] = local ? 0 : 2;
      for (var k = 1; k <= m; k++) {
        var d = prev[k - 1] + sc(A.charAt(i - 1), B.charAt(k - 1));
        var u = prev[k] + gap;
        var l = curr[k - 1] + gap;
        // diagonal wins ties, then up, then left
        var v = d, which = 1;
        if (u > v) { v = u; which = 2; }
        if (l > v) { v = l; which = 3; }
        if (local && v < 0) { v = 0; which = 0; }
        curr[k] = v;
        dir[i * width + k] = which;
        if (local && v > best) { best = v; bestI = i; bestJ = k; }
      }
      var swap = prev; prev = curr; curr = swap;
    }
    if (!local) { best = prev[m]; bestI = n; bestJ = m; }

    // traceback
    var outA = [], outB = [];
    var i2 = bestI, j2 = bestJ;
    while (i2 > 0 || j2 > 0) {
      var step = dir[i2 * width + j2];
      if (local && (step === 0 || (i2 === 0 || j2 === 0))) break;
      if (step === 1 && i2 > 0 && j2 > 0) {
        outA.push(A.charAt(i2 - 1)); outB.push(B.charAt(j2 - 1)); i2--; j2--;
      } else if (step === 2 && i2 > 0) {
        outA.push(A.charAt(i2 - 1)); outB.push(GAP); i2--;
      } else if (step === 3 && j2 > 0) {
        outA.push(GAP); outB.push(B.charAt(j2 - 1)); j2--;
      } else if (i2 > 0) {
        outA.push(A.charAt(i2 - 1)); outB.push(GAP); i2--;
      } else {
        outA.push(GAP); outB.push(B.charAt(j2 - 1)); j2--;
      }
    }
    var alnA = outA.reverse().join("");
    var alnB = outB.reverse().join("");

    return summarise(A, B, alnA, alnB, {
      ok: true, mode: mode, type: type, score: best,
      match: match, mismatch: mismatch, gap: gap, matrix: matrix,
      startA: i2 + 1, startB: j2 + 1, endA: bestI, endB: bestJ,
      cells: (n + 1) * (m + 1)
    });
  }

  /* IUPAC-aware "could these be the same residue" test, used only to label
     a column. It never changes the score, because a scoring scheme that
     rewarded ambiguity would reward uninformative sequence. */
  var IUPAC_NT = {
    A: "A", C: "C", G: "G", T: "T", U: "T",
    R: "AG", Y: "CT", S: "CG", W: "AT", K: "GT", M: "AC",
    B: "CGT", D: "AGT", H: "ACT", V: "ACG", N: "ACGT"
  };
  function ambiguousMatch(a, b, type) {
    if (a === b) return false;
    if (type !== "nucleotide") {
      // B = D or N, Z = E or Q, J = I or L, X = anything
      var P = { B: "DN", Z: "EQ", J: "IL", X: "ACDEFGHIKLMNPQRSTVWY" };
      var sa = P[a] || a, sb = P[b] || b;
      if (!P[a] && !P[b]) return false;
      for (var i = 0; i < sa.length; i++) if (sb.indexOf(sa.charAt(i)) !== -1) return true;
      return false;
    }
    var xa = IUPAC_NT[a], xb = IUPAC_NT[b];
    if (!xa || !xb) return false;
    if (xa.length === 1 && xb.length === 1) return false;
    for (var k = 0; k < xa.length; k++) if (xb.indexOf(xa.charAt(k)) !== -1) return true;
    return false;
  }

  function summarise(A, B, alnA, alnB, meta) {
    var cols = alnA.length;
    var identical = 0, mismatches = 0, gapsA = 0, gapsB = 0, ambiguous = 0;
    var columns = [];
    for (var i = 0; i < cols; i++) {
      var a = alnA.charAt(i), b = alnB.charAt(i), kind;
      if (a === GAP) { gapsA++; kind = "gapA"; }
      else if (b === GAP) { gapsB++; kind = "gapB"; }
      else if (a === b) { identical++; kind = "match"; }
      else if (ambiguousMatch(a, b, meta.type)) { ambiguous++; kind = "ambiguous"; }
      else { mismatches++; kind = "mismatch"; }
      columns.push(kind);
    }
    var alignedPairs = identical + mismatches + ambiguous;
    var gapCount = gapsA + gapsB;

    /* Percent identity has no single definition, so both denominators are
       reported and each is named where it is shown. */
    var identityOverColumns = cols ? identical / cols * 100 : null;
    var identityOverPairs = alignedPairs ? identical / alignedPairs * 100 : null;

    return {
      ok: true,
      mode: meta.mode, type: meta.type, score: meta.score,
      settings: {
        match: meta.match, mismatch: meta.mismatch, gap: meta.gap,
        matrix: meta.matrix, mode: meta.mode, type: meta.type
      },
      a: A, b: B, alignedA: alnA, alignedB: alnB, columns: columns,
      length: cols,
      identical: identical, mismatches: mismatches, ambiguous: ambiguous,
      gapsInA: gapsA, gapsInB: gapsB, gaps: gapCount,
      alignedPairs: alignedPairs,
      identityOverColumns: identityOverColumns,
      identityOverPairs: identityOverPairs,
      coverageA: A.length ? (alnA.length - gapsA) / A.length * 100 : null,
      coverageB: B.length ? (alnB.length - gapsB) / B.length * 100 : null,
      startA: meta.startA, endA: meta.endA, startB: meta.startB, endB: meta.endB,
      cells: meta.cells
    };
  }

  /* Position-by-position map from one sequence to the other, 1-based.
     A position with no partner is reported as null rather than skipped, so
     the map has one row per residue of the reference. */
  function coordinateMap(res, referenceIsA) {
    if (!res || !res.ok) return [];
    var refAln = referenceIsA ? res.alignedA : res.alignedB;
    var qryAln = referenceIsA ? res.alignedB : res.alignedA;
    var refPos = (referenceIsA ? res.startA : res.startB) - 1;
    var qryPos = (referenceIsA ? res.startB : res.startA) - 1;
    var rows = [];
    for (var i = 0; i < refAln.length; i++) {
      var r = refAln.charAt(i), q = qryAln.charAt(i);
      if (r !== GAP) refPos++;
      if (q !== GAP) qryPos++;
      if (r === GAP) continue;        // nothing in the reference to key on
      rows.push({
        referencePosition: refPos,
        referenceResidue: r,
        queryPosition: q === GAP ? null : qryPos,
        queryResidue: q === GAP ? null : q,
        status: q === GAP ? "deleted"
              : r === q ? "identical"
              : ambiguousMatch(r, q, res.type) ? "ambiguous" : "substituted"
      });
    }
    return rows;
  }

  /* Differences relative to a declared reference. The direction matters:
     a gap is only an insertion or a deletion once you have said which
     sequence you are calling the reference. */
  function events(res, referenceIsA) {
    if (!res || !res.ok) return [];
    var refAln = referenceIsA ? res.alignedA : res.alignedB;
    var qryAln = referenceIsA ? res.alignedB : res.alignedA;
    var refPos = (referenceIsA ? res.startA : res.startB) - 1;
    var qryPos = (referenceIsA ? res.startB : res.startA) - 1;
    var out = [], run = null;

    function flush() { if (run) { out.push(run); run = null; } }

    for (var i = 0; i < refAln.length; i++) {
      var r = refAln.charAt(i), q = qryAln.charAt(i);
      if (r !== GAP) refPos++;
      if (q !== GAP) qryPos++;

      if (r !== GAP && q !== GAP) {
        if (r === q || ambiguousMatch(r, q, res.type)) { flush(); continue; }
        flush();
        out.push({ type: "substitution", referenceStart: refPos, referenceEnd: refPos,
                   queryStart: qryPos, queryEnd: qryPos, reference: r, query: q,
                   label: r + refPos + q, length: 1 });
      } else if (q === GAP) {
        // present in the reference, absent from the query
        if (run && run.type === "deletion" && run.referenceEnd === refPos - 1) {
          run.referenceEnd = refPos; run.reference += r; run.length++;
        } else { flush(); run = { type: "deletion", referenceStart: refPos, referenceEnd: refPos,
                                  queryStart: qryPos, queryEnd: qryPos, reference: r, query: "",
                                  length: 1 }; }
      } else {
        // present in the query, absent from the reference
        if (run && run.type === "insertion" && run.queryEnd === qryPos - 1) {
          run.queryEnd = qryPos; run.query += q; run.length++;
        } else { flush(); run = { type: "insertion", referenceStart: refPos, referenceEnd: refPos,
                                  queryStart: qryPos, queryEnd: qryPos, reference: "", query: q,
                                  length: 1 }; }
      }
    }
    flush();
    out.forEach(function (e) {
      if (e.type === "deletion") e.label = "del " + e.referenceStart +
        (e.length > 1 ? "-" + e.referenceEnd : "") + " (" + e.reference + ")";
      if (e.type === "insertion") e.label = "ins after " + e.referenceStart +
        " (" + e.query + ")";
    });
    return out;
  }

  function toFasta(name, seq, width) {
    width = width || 60;
    var out = ">" + (name || "sequence") + "\n";
    for (var i = 0; i < seq.length; i += width) out += seq.substr(i, width) + "\n";
    return out;
  }

  function matrixList() {
    return Object.keys(MATRICES).map(function (k) { return { id: k, name: MATRICES[k].name }; });
  }

  return {
    MAX_CELLS: MAX_CELLS,
    MATRICES: MATRICES,
    matrixList: matrixList,
    parseTwo: parseTwo,
    clean: clean,
    align: align,
    coordinateMap: coordinateMap,
    events: events,
    ambiguousMatch: ambiguousMatch,
    toFasta: toFasta
  };
});
