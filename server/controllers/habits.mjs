export function habitControllers(habits) {
  return {
    async list(req, res) {
      res.json(await habits.list(req.session.userId));
    },
    async create(req, res) {
      const habit = await habits.create(req.session.userId, req.body);
      res.location(`/api/habits/${habit.id}`).status(201).json(habit);
    },
    async get(req, res) {
      res.json(await habits.get(req.session.userId, req.params.id));
    },
    async update(req, res) {
      res.json(await habits.update(req.session.userId, req.params.id, req.body));
    },
    async archive(req, res) {
      res.json(await habits.archive(req.session.userId, req.params.id));
    },
    async setCompletion(req, res) {
      res.json(await habits.setCompletion(req.session.userId, req.params.id, req.params.date, req.body));
    },
    async history(req, res) {
      res.json(await habits.history(req.session.userId, req.query));
    },
    async workspace(req, res) {
      res.json(await habits.workspace(req.session.userId));
    },
    async importHabits(req, res) {
      res.json(await habits.importHabits(req.session.userId, req.body));
    },
    async progress(req, res) {
      res.json(await habits.progress(req.session.userId, req.query));
    }
  };
}
