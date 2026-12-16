export interface LineupPlayer {
  name: string;
  accept: string[]; // nomes aceitos (sobrenome, apelido)
  pos: 'GOL' | 'DEF' | 'MEI' | 'ATA';
}

export interface Lineup {
  id: string;
  title: string;
  team: string;
  match: string;
  date: string;
  formation: string;
  players: LineupPlayer[];
}

const P = (name: string, pos: LineupPlayer['pos'], ...accept: string[]): LineupPlayer => ({ name, pos, accept: [name, ...accept] });

/** Escalações titulares de partidas históricas, revisadas manualmente. */
export const LINEUPS: Lineup[] = [
  { id: 'bra-2002', title: 'Final da Copa de 2002', team: 'Brasil', match: 'Brasil 2 x 0 Alemanha', date: '30/06/2002', formation: '3-4-1-2',
    players: [P('Marcos', 'GOL', 'Marcos Roberto'), P('Lúcio', 'DEF'), P('Edmílson', 'DEF'), P('Roque Júnior', 'DEF', 'Roque Junior'), P('Cafu', 'DEF'), P('Gilberto Silva', 'MEI', 'Gilberto'), P('Kléberson', 'MEI', 'Kleberson'), P('Roberto Carlos', 'DEF'), P('Ronaldinho', 'MEI', 'Ronaldinho Gaúcho'), P('Rivaldo', 'ATA'), P('Ronaldo', 'ATA', 'Ronaldo Fenômeno', 'Ronaldo Nazário')] },
  { id: 'bra-1970', title: 'Final da Copa de 1970', team: 'Brasil', match: 'Brasil 4 x 1 Itália', date: '21/06/1970', formation: '4-2-4',
    players: [P('Félix', 'GOL', 'Felix'), P('Carlos Alberto', 'DEF', 'Carlos Alberto Torres'), P('Brito', 'DEF'), P('Piazza', 'DEF', 'Wilson Piazza'), P('Everaldo', 'DEF'), P('Clodoaldo', 'MEI'), P('Gérson', 'MEI', 'Gerson'), P('Jairzinho', 'ATA'), P('Tostão', 'ATA', 'Tostao'), P('Pelé', 'ATA', 'Pele'), P('Rivelino', 'MEI', 'Rivellino', 'Roberto Rivelino')] },
  { id: 'arg-2022', title: 'Final da Copa de 2022', team: 'Argentina', match: 'Argentina 3 x 3 França (4 x 2 nos pênaltis)', date: '18/12/2022', formation: '4-3-3',
    players: [P('Emiliano Martínez', 'GOL', 'Dibu', 'Dibu Martínez', 'Emi Martínez'), P('Nahuel Molina', 'DEF', 'Molina'), P('Cristian Romero', 'DEF', 'Cuti Romero', 'Romero'), P('Nicolás Otamendi', 'DEF', 'Otamendi'), P('Nicolás Tagliafico', 'DEF', 'Tagliafico'), P('Rodrigo De Paul', 'MEI', 'De Paul'), P('Enzo Fernández', 'MEI', 'Enzo'), P('Alexis Mac Allister', 'MEI', 'Mac Allister'), P('Lionel Messi', 'ATA', 'Messi'), P('Julián Álvarez', 'ATA', 'Julian Alvarez', 'Álvarez'), P('Ángel Di María', 'ATA', 'Di María', 'Di Maria')] },
  { id: 'esp-2010', title: 'Final da Copa de 2010', team: 'Espanha', match: 'Espanha 1 x 0 Holanda (prorrogação)', date: '11/07/2010', formation: '4-2-3-1',
    players: [P('Iker Casillas', 'GOL', 'Casillas'), P('Sergio Ramos', 'DEF', 'Ramos'), P('Gerard Piqué', 'DEF', 'Piqué', 'Pique'), P('Carles Puyol', 'DEF', 'Puyol'), P('Joan Capdevila', 'DEF', 'Capdevila'), P('Sergio Busquets', 'MEI', 'Busquets'), P('Xabi Alonso', 'MEI', 'Alonso'), P('Pedro', 'ATA', 'Pedro Rodríguez'), P('Xavi', 'MEI', 'Xavi Hernández'), P('Andrés Iniesta', 'MEI', 'Iniesta'), P('David Villa', 'ATA', 'Villa')] },
  { id: 'ger-2014', title: 'Semifinal da Copa de 2014 (o 7 a 1)', team: 'Alemanha', match: 'Brasil 1 x 7 Alemanha', date: '08/07/2014', formation: '4-3-3',
    players: [P('Manuel Neuer', 'GOL', 'Neuer'), P('Philipp Lahm', 'DEF', 'Lahm'), P('Jérôme Boateng', 'DEF', 'Boateng'), P('Mats Hummels', 'DEF', 'Hummels'), P('Benedikt Höwedes', 'DEF', 'Höwedes', 'Howedes'), P('Bastian Schweinsteiger', 'MEI', 'Schweinsteiger'), P('Sami Khedira', 'MEI', 'Khedira'), P('Toni Kroos', 'MEI', 'Kroos'), P('Thomas Müller', 'ATA', 'Müller', 'Muller'), P('Mesut Özil', 'ATA', 'Özil', 'Ozil'), P('Miroslav Klose', 'ATA', 'Klose')] },
  { id: 'bra-2014', title: 'Semifinal da Copa de 2014 (o 7 a 1)', team: 'Brasil', match: 'Brasil 1 x 7 Alemanha', date: '08/07/2014', formation: '4-2-3-1',
    players: [P('Júlio César', 'GOL', 'Julio Cesar'), P('Maicon', 'DEF'), P('David Luiz', 'DEF'), P('Dante', 'DEF'), P('Marcelo', 'DEF'), P('Luiz Gustavo', 'MEI'), P('Fernandinho', 'MEI'), P('Hulk', 'ATA'), P('Oscar', 'MEI'), P('Bernard', 'ATA'), P('Fred', 'ATA')] },
  { id: 'barca-2011', title: 'Final da Champions 2011', team: 'Barcelona', match: 'Barcelona 3 x 1 Manchester United', date: '28/05/2011', formation: '4-3-3',
    players: [P('Víctor Valdés', 'GOL', 'Valdés', 'Valdes'), P('Daniel Alves', 'DEF', 'Dani Alves'), P('Gerard Piqué', 'DEF', 'Piqué', 'Pique'), P('Javier Mascherano', 'DEF', 'Mascherano'), P('Éric Abidal', 'DEF', 'Abidal'), P('Sergio Busquets', 'MEI', 'Busquets'), P('Xavi', 'MEI', 'Xavi Hernández'), P('Andrés Iniesta', 'MEI', 'Iniesta'), P('Pedro', 'ATA', 'Pedro Rodríguez'), P('Lionel Messi', 'ATA', 'Messi'), P('David Villa', 'ATA', 'Villa')] },
  { id: 'liv-2005', title: 'Final da Champions 2005 (Istambul)', team: 'Liverpool', match: 'Milan 3 x 3 Liverpool (2 x 3 nos pênaltis)', date: '25/05/2005', formation: '4-4-1-1',
    players: [P('Jerzy Dudek', 'GOL', 'Dudek'), P('Steve Finnan', 'DEF', 'Finnan'), P('Jamie Carragher', 'DEF', 'Carragher'), P('Sami Hyypiä', 'DEF', 'Hyypiä', 'Hyypia'), P('Djimi Traoré', 'DEF', 'Traoré', 'Traore'), P('Luis García', 'MEI', 'Luis Garcia'), P('Xabi Alonso', 'MEI', 'Alonso'), P('Steven Gerrard', 'MEI', 'Gerrard'), P('John Arne Riise', 'MEI', 'Riise'), P('Harry Kewell', 'ATA', 'Kewell'), P('Milan Baroš', 'ATA', 'Baroš', 'Baros')] },
  { id: 'fra-1998', title: 'Final da Copa de 1998', team: 'França', match: 'França 3 x 0 Brasil', date: '12/07/1998', formation: '4-3-2-1',
    players: [P('Fabien Barthez', 'GOL', 'Barthez'), P('Lilian Thuram', 'DEF', 'Thuram'), P('Frank Leboeuf', 'DEF', 'Leboeuf'), P('Marcel Desailly', 'DEF', 'Desailly'), P('Bixente Lizarazu', 'DEF', 'Lizarazu'), P('Christian Karembeu', 'MEI', 'Karembeu'), P('Didier Deschamps', 'MEI', 'Deschamps'), P('Emmanuel Petit', 'MEI', 'Petit'), P('Zinedine Zidane', 'MEI', 'Zidane', 'Zizou'), P('Youri Djorkaeff', 'MEI', 'Djorkaeff'), P("Stéphane Guivarc'h", 'ATA', 'Guivarch', "Guivarc'h")] },
  { id: 'rma-2017', title: 'Final da Champions 2017', team: 'Real Madrid', match: 'Juventus 1 x 4 Real Madrid', date: '03/06/2017', formation: '4-3-1-2',
    players: [P('Keylor Navas', 'GOL', 'Navas'), P('Dani Carvajal', 'DEF', 'Carvajal'), P('Raphaël Varane', 'DEF', 'Varane'), P('Sergio Ramos', 'DEF', 'Ramos'), P('Marcelo', 'DEF'), P('Luka Modrić', 'MEI', 'Modric', 'Modrić'), P('Casemiro', 'MEI'), P('Toni Kroos', 'MEI', 'Kroos'), P('Isco', 'MEI'), P('Karim Benzema', 'ATA', 'Benzema'), P('Cristiano Ronaldo', 'ATA', 'CR7', 'Ronaldo', 'Cristiano')] },
  { id: 'fla-1981', title: 'Final do Mundial de 1981', team: 'Flamengo', match: 'Flamengo 3 x 0 Liverpool', date: '13/12/1981', formation: '4-3-3',
    players: [P('Raul', 'GOL', 'Raul Plassmann'), P('Leandro', 'DEF'), P('Marinho', 'DEF'), P('Mozer', 'DEF'), P('Júnior', 'DEF', 'Junior', 'Leovegildo Júnior'), P('Andrade', 'MEI'), P('Adílio', 'MEI', 'Adilio'), P('Zico', 'MEI'), P('Tita', 'ATA'), P('Nunes', 'ATA'), P('Lico', 'ATA')] },
  { id: 'fla-2019', title: 'Final da Libertadores 2019', team: 'Flamengo', match: 'Flamengo 2 x 1 River Plate', date: '23/11/2019', formation: '4-4-2',
    players: [P('Diego Alves', 'GOL'), P('Rafinha', 'DEF'), P('Rodrigo Caio', 'DEF'), P('Pablo Marí', 'DEF', 'Pablo Mari', 'Marí'), P('Filipe Luís', 'DEF', 'Filipe Luis'), P('Willian Arão', 'MEI', 'Arão', 'Arao'), P('Gerson', 'MEI'), P('Everton Ribeiro', 'MEI'), P('Giorgian de Arrascaeta', 'MEI', 'Arrascaeta'), P('Bruno Henrique', 'ATA'), P('Gabriel Barbosa', 'ATA', 'Gabigol', 'Gabi')] },
];
