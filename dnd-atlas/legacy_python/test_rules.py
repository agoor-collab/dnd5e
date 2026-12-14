import unittest
from schema import character, calculate

class Rules2014(unittest.TestCase):
    def test_proficiency_tiers_and_negative_modifiers(self):
        for level,pb in [(1,2),(4,2),(5,3),(8,3),(9,4),(12,4),(13,5),(16,5),(17,6),(20,6)]:
            c=calculate(character({'level':level,'stats':{'str':7}}));self.assertEqual(c['proficiencyBonus'],pb);self.assertEqual(c['modifiers']['str'],-2)

    def test_armor_caps_and_shield(self):
        for kind,base,ac in [('none',10,16),('light',12,18),('medium',14,18),('heavy',16,18)]:
            c=calculate(character({'stats':{'dex':18},'combat':{'armor':kind,'baseAC':base,'shield':True}}));self.assertEqual(c['ac'],ac)
        c=calculate(character({'stats':{'dex':8},'combat':{'armor':'medium','baseAC':14}}));self.assertEqual(c['ac'],13)

    def test_expertise_and_magic(self):
        c=calculate(character({'level':5,'stats':{'wis':16,'dex':12},'skills':{'perception':'expertise'},'saves':{'wis':True},'combat':{'spellAbility':'wis','initiativeBonus':2}}));self.assertEqual((c['skills']['perception'],c['passivePerception'],c['saves']['wis']),(9,19,6));self.assertEqual((c['spellDC'],c['spellAttack'],c['initiative']),(14,6,3))

if __name__=='__main__':unittest.main()
